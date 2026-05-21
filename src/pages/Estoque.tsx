import { useState } from "react";
import { useAuth } from "@/hooks/useAuth";
import { Navigate, Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useCheckPermissao } from "@/hooks/useCheckPermissao";
import { useUnidades } from "@/hooks/useUnidades";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { AbaPerdasEstoque } from "@/components/perdas/AbaPerdasEstoque";
import { toast } from "sonner";
import {
  ArrowLeft, Package, AlertTriangle, CheckCircle, XCircle,
  SlidersHorizontal, ArrowDownRight, ArrowUpRight, CheckSquare, X
} from "lucide-react";

type ProdutoEstoque = {
  id: string;
  nome: string;
  controla_estoque: boolean;
  estoque_minimo: number;
  modo_custo: string;
  estoque: { quantidade_atual: number } | null;
};

type AjusteMode = "definir" | "adicionar" | "subtrair";

// ── Design System (themed) ──────────────────────────────────────────

const CardOS = ({ children, className = "", onClick }: {
  children: React.ReactNode;
  className?: string;
  onClick?: () => void;
}) => (
  <div onClick={onClick} className={`rounded-[2rem] p-6 flex flex-col relative overflow-hidden bg-card border border-border text-foreground ${className}`}>
    {children}
  </div>
);

const ButtonOS = ({ children, variant = "default", size = "default", className = "", ...props }: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "default" | "outline" | "ghost" | "danger";
  size?: "default" | "sm" | "icon";
}) => {
  const base = "inline-flex items-center justify-center font-bold transition-all focus-visible:outline-none disabled:opacity-50 disabled:pointer-events-none rounded-full";
  const sizes = { default: "h-12 px-6 py-2 text-sm", sm: "h-10 px-5 text-xs", icon: "h-10 w-10" };
  const variants = {
    default: "bg-orange-500 text-white hover:bg-orange-400 shadow-[0_0_15px_rgba(249,115,22,0.2)]",
    outline: "border border-border bg-transparent text-foreground hover:bg-muted",
    ghost: "text-muted-foreground hover:text-foreground hover:bg-muted",
    danger: "bg-red-500 text-white hover:bg-red-600 shadow-[0_0_15px_rgba(239,68,68,0.2)]",
  };
  return (
    <button className={`${base} ${sizes[size]} ${variants[variant]} ${className}`} {...props}>
      {children}
    </button>
  );
};

const InputOS = ({ className = "", ...props }: React.InputHTMLAttributes<HTMLInputElement>) => (
  <input
    className={`flex h-12 w-full rounded-2xl border border-border bg-background px-4 py-2 text-sm font-bold text-foreground focus:outline-none focus:border-orange-500 focus:ring-1 focus:ring-orange-500 transition-all ${className}`}
    {...props}
  />
);

const LabelOS = ({ children, className = "" }: { children: React.ReactNode; className?: string }) => (
  <label className={`text-[10px] font-bold uppercase tracking-widest text-muted-foreground mb-2 block ${className}`}>
    {children}
  </label>
);

const BadgeOS = ({ children, variant = "default", className = "" }: {
  children: React.ReactNode;
  variant?: "default" | "success" | "warning" | "danger";
  className?: string;
}) => {
  const variants = {
    default: "bg-muted text-muted-foreground",
    success: "bg-orange-500/10 text-orange-400 border border-orange-500/20",
    warning: "bg-amber-400/10 text-amber-400 border border-amber-400/20",
    danger: "bg-red-500/10 text-red-400 border border-red-500/20",
  };
  return (
    <span className={`px-2.5 py-1 text-[10px] uppercase tracking-widest font-bold rounded-md ${variants[variant]} ${className}`}>
      {children}
    </span>
  );
};

const ModalOS = ({ open, onClose, title, children, footer }: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
  footer: React.ReactNode;
}) => {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-card border border-border rounded-[2rem] w-full max-w-md overflow-hidden flex flex-col shadow-2xl">
        <div className="p-6 border-b border-border flex items-center justify-between bg-muted/30">
          <h2 className="text-xl font-bold text-foreground tracking-tight">{title}</h2>
          <button onClick={onClose} className="p-2 text-muted-foreground hover:text-foreground transition-colors rounded-full hover:bg-muted">
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="p-6 space-y-6">{children}</div>
        <div className="p-6 border-t border-border bg-muted/30 flex flex-col sm:flex-row justify-end gap-3">
          {footer}
        </div>
      </div>
    </div>
  );
};

// ── Main Component ─────────────────────────────────────────

export default function Estoque() {
  const { usuario, loading } = useAuth();
  const { estabelecimentoAtivoId } = useUnidades();
  const queryClient = useQueryClient();
  const checkPermissao = useCheckPermissao();

  const estabId = estabelecimentoAtivoId ?? usuario?.estabelecimento_id;

  const searchParams = new URLSearchParams(window.location.search);
  const initialTab = searchParams.get("tab") === "perdas" ? "perdas" : "estoque";
  const [activeTab, setActiveTab] = useState<"estoque" | "perdas">(initialTab);
  
  const [ajusteOpen, setAjusteOpen] = useState(false);
  const [confirmAjuste, setConfirmAjuste] = useState(false);
  const [produtoSel, setProdutoSel] = useState<ProdutoEstoque | null>(null);
  const [modo, setModo] = useState<AjusteMode>("definir");
  const [valor, setValor] = useState("");

  const { data: produtos = [], isLoading } = useQuery({
    queryKey: ["estoque-produtos", estabId],
    queryFn: async () => {
      if (!estabId) return [];
      const { data, error } = await supabase
        .from("produtos")
        .select("id, nome, controla_estoque, estoque_minimo, modo_custo, estoque(quantidade_atual)")
        .eq("estabelecimento_id", estabId)
        .or("controla_estoque.eq.true,modo_custo.eq.manual")
        .eq("ativo", true)
        .order("nome");
      if (error) throw error;
      return data as ProdutoEstoque[];
    },
    enabled: !!estabId,
  });

  const ajusteMutation = useMutation({
    mutationFn: async () => {
      if (!produtoSel) return;
      const qtdAtual = produtoSel.estoque?.quantidade_atual ?? 0;
      const v = parseInt(valor, 10);
      if (isNaN(v) || v < 0) throw new Error("Informe um valor válido (≥ 0)");

      let novaQtd: number;
      if (modo === "definir") {
        novaQtd = v;
      } else if (modo === "adicionar") {
        novaQtd = qtdAtual + v;
      } else {
        novaQtd = qtdAtual - v;
        if (novaQtd < 0) throw new Error("Não é permitido deixar o estoque negativo");
      }

      const { error } = await supabase.from("movimentacoes_estoque").insert({
        produto_id: produtoSel.id,
        tipo: "ajuste",
        quantidade: novaQtd,
        usuario_id: usuario!.id,
        observacao: `Ajuste manual — ${modo} → ${novaQtd}`,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["estoque-produtos"] });
      toast.success("Estoque ajustado com sucesso!");
      setAjusteOpen(false);
      setValor("");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const openAjuste = (p: ProdutoEstoque) => {
    if (!checkPermissao("estoque", "baixa_manual")) return;
    setProdutoSel(p);
    setModo("definir");
    setValor("");
    setAjusteOpen(true);
  };

  // ProtectedRoute handles auth loading
  if (!usuario) return <Navigate to="/login" replace />;
  if (usuario.tipo !== "admin") return <Navigate to="/" replace />;

  const getStatus = (p: ProdutoEstoque) => {
    const qtd = p.estoque?.quantidade_atual ?? 0;
    if (qtd <= 0) return "critico";
    if (qtd <= p.estoque_minimo) return "baixo";
    return "ok";
  };

  const statusConfig = {
    ok:      { label: "Normal",  icon: CheckCircle,   colorClass: "text-orange-400", badgeVariant: "success" as const },
    baixo:   { label: "Atenção", icon: AlertTriangle, colorClass: "text-amber-400", badgeVariant: "warning" as const },
    critico: { label: "Crítico", icon: XCircle,       colorClass: "text-red-400",   badgeVariant: "danger" as const },
  };

  const stats = {
    ok: produtos.filter((p) => getStatus(p) === "ok").length,
    baixo: produtos.filter((p) => getStatus(p) === "baixo").length,
    critico: produtos.filter((p) => getStatus(p) === "critico").length,
  };

  return (
    <div className="min-h-full bg-background text-foreground font-sans selection:bg-orange-400/30 selection:text-orange-400 pb-20 relative">
      

      {/* ── Header ── */}
      <header className="border-b border-border bg-background/80 backdrop-blur-md sticky top-0 z-10 px-6 py-4 flex items-center gap-4">
        <Link to="/">
          <ButtonOS variant="outline" size="icon" className="h-10 w-10 shrink-0 rounded-xl">
            <ArrowLeft className="h-5 w-5" />
          </ButtonOS>
        </Link>
        <div className="flex-1 min-w-0">
          <h1 className="text-xl font-bold text-foreground tracking-tight">Gestão de Inventário</h1>
          <p className="text-[10px] font-medium text-muted-foreground uppercase tracking-widest mt-0.5">Estoque e Registo de Perdas</p>
        </div>
      </header>

      <main className="max-w-4xl mx-auto p-6 space-y-6">

        {/* ── Tabs ── */}
        <div className="flex gap-2 border-b border-border pb-6 overflow-x-auto">
          {[
            { id: "estoque" as const, label: "Estoque Atual", icon: Package },
            { id: "perdas" as const, label: "Registo de Perdas", icon: AlertTriangle },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`px-5 py-3 rounded-full text-sm font-bold transition-all whitespace-nowrap flex items-center gap-2 ${
                activeTab === tab.id
                  ? "bg-orange-500 text-white"
                  : "bg-card text-muted-foreground hover:text-foreground hover:bg-muted border border-border"
              }`}
            >
              <tab.icon className="h-4 w-4" />
              {tab.label}
            </button>
          ))}
        </div>

        {/* ── Aba: Estoque ── */}
        {activeTab === "estoque" && (
          <div className="space-y-6">

            {/* Stats */}
            {produtos.length > 0 && (
              <div className="grid grid-cols-3 gap-4" data-tour="alertas">
                <CardOS className="p-5 justify-center items-center text-center border-orange-500/20 bg-orange-500/5">
                  <p className="text-[10px] text-muted-foreground uppercase tracking-widest font-bold mb-2">Normal</p>
                  <p className="text-3xl font-extrabold text-orange-400">{stats.ok}</p>
                </CardOS>
                <CardOS className="p-5 justify-center items-center text-center border-amber-400/20 bg-amber-400/5">
                  <p className="text-[10px] text-muted-foreground uppercase tracking-widest font-bold mb-2">Atenção</p>
                  <p className="text-3xl font-extrabold text-amber-400">{stats.baixo}</p>
                </CardOS>
                <CardOS className="p-5 justify-center items-center text-center border-red-500/20 bg-red-500/5">
                  <p className="text-[10px] text-red-400/80 uppercase tracking-widest font-bold mb-2">Crítico</p>
                  <p className="text-3xl font-extrabold text-red-400">{stats.critico}</p>
                </CardOS>
              </div>
            )}

            {/* Lista */}
            <CardOS className="p-0 overflow-hidden" data-tour="lista-estoque">
              <div className="p-5 border-b border-border flex justify-between items-center bg-card">
                <h3 className="text-foreground font-extrabold tracking-tight flex items-center gap-2">
                  <Package className="h-5 w-5 text-orange-400" />
                  Itens Controlados
                </h3>
              </div>

              <div className="p-2 sm:p-4 space-y-2">
                {isLoading ? (
                  <div className="py-12 flex justify-center">
                    <p className="text-muted-foreground font-bold uppercase tracking-widest text-xs animate-pulse">A Carregar Inventário...</p>
                  </div>
                ) : produtos.length === 0 ? (
                  <div className="text-center py-12 px-4 space-y-4">
                    <div className="w-16 h-16 bg-muted rounded-full flex items-center justify-center mx-auto">
                      <Package className="h-8 w-8 text-muted-foreground" />
                    </div>
                    <div>
                      <p className="text-base font-extrabold text-foreground">Inventário Vazio</p>
                      <p className="text-xs font-medium text-muted-foreground mt-2 max-w-sm mx-auto leading-relaxed">
                        Nenhum produto está configurado para controlar o estoque. Pode ativar isto editando o produto no seu <strong>Cardápio</strong>.
                      </p>
                    </div>
                  </div>
                ) : (
                  produtos.map((p) => {
                    const status = getStatus(p);
                    const cfg = statusConfig[status];
                    const Icon = cfg.icon;
                    const qtd = p.estoque?.quantidade_atual ?? 0;
                    return (
                      <div key={p.id} className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-2xl border border-border bg-muted/20 p-4 hover:border-border transition-colors group">
                        <div className="flex items-center gap-4 flex-1 min-w-0">
                          <div className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 bg-muted border border-border ${cfg.colorClass}`}>
                            <Icon className="h-5 w-5" />
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-bold text-foreground truncate">{p.nome}</p>
                            <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest mt-1">
                              Mínimo exigido: <strong className="text-foreground/70">{p.estoque_minimo}</strong>
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center justify-between sm:justify-end gap-4 shrink-0 pl-14 sm:pl-0">
                          <BadgeOS variant={cfg.badgeVariant}>
                            {qtd} unid. · {cfg.label}
                          </BadgeOS>
                          <ButtonOS
                            variant="outline"
                            size="icon"
                            className="h-9 w-9 rounded-xl group-hover:border-orange-500/50 group-hover:text-orange-400 transition-colors"
                            onClick={() => openAjuste(p)}
                          >
                            <SlidersHorizontal className="h-4 w-4" />
                          </ButtonOS>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </CardOS>
          </div>
        )}

        {/* ── Aba: Perdas ── */}
        {activeTab === "perdas" && (
          <div>
            <AbaPerdasEstoque />
          </div>
        )}

      </main>

      {/* ── Modal: Ajuste ── */}
      {/* Confirmação de ajuste */}
      <ModalOS
        open={ajusteOpen && !!valor && !ajusteMutation.isPending && confirmAjuste}
        onClose={() => setConfirmAjuste(false)}
        title="Confirmar Ajuste de Estoque"
        footer={
          <>
            <ButtonOS variant="ghost" onClick={() => setConfirmAjuste(false)}>Cancelar</ButtonOS>
            <ButtonOS onClick={() => { setConfirmAjuste(false); ajusteMutation.mutate(); }} disabled={ajusteMutation.isPending}>
              Sim, Ajustar
            </ButtonOS>
          </>
        }
      >
        <p className="text-sm font-medium text-muted-foreground leading-relaxed">
          Tem certeza que deseja alterar o estoque de <strong className="text-foreground">{produtoSel?.nome}</strong>?
          Esta ação será registrada como movimentação manual.
        </p>
      </ModalOS>

      <ModalOS
        open={ajusteOpen && !confirmAjuste}
        onClose={() => { setAjusteOpen(false); setValor(""); }}
        title="Acerto de Inventário"
        footer={
          <>
            <ButtonOS variant="ghost" onClick={() => { setAjusteOpen(false); setValor(""); }}>Cancelar</ButtonOS>
            <ButtonOS onClick={() => setConfirmAjuste(true)} disabled={ajusteMutation.isPending || !valor}>
              {ajusteMutation.isPending ? "A Processar..." : "Confirmar Ajuste"}
            </ButtonOS>
          </>
        }
      >
        {produtoSel && (
          <div className="space-y-6">

            {/* Info Produto */}
            <div className="rounded-2xl bg-muted/30 border border-border p-5">
              <p className="font-extrabold text-foreground text-lg mb-2 leading-tight">{produtoSel.nome}</p>
              <div className="flex items-center gap-4 text-sm">
                <div>
                  <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest block mb-1">Atual</span>
                  <span className="font-extrabold text-orange-400">{produtoSel.estoque?.quantidade_atual ?? 0}</span>
                </div>
                <div className="h-8 w-px bg-border" />
                <div>
                  <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest block mb-1">Mínimo</span>
                  <span className="font-bold text-foreground">{produtoSel.estoque_minimo}</span>
                </div>
              </div>
            </div>

            {/* Modo */}
            <div className="space-y-3">
              <LabelOS>Natureza da Operação</LabelOS>
              <div className="grid grid-cols-3 gap-2 bg-card p-1 rounded-2xl border border-border">
                {([
                  { id: "definir" as AjusteMode, label: "Definir", icon: CheckSquare },
                  { id: "adicionar" as AjusteMode, label: "Somar", icon: ArrowUpRight },
                  { id: "subtrair" as AjusteMode, label: "Subtrair", icon: ArrowDownRight },
                ]).map((m) => (
                  <button
                    key={m.id}
                    onClick={() => setModo(m.id)}
                    className={`flex flex-col items-center justify-center gap-1.5 py-3 rounded-xl text-xs font-bold transition-all ${
                      modo === m.id ? "bg-orange-500 text-white shadow-md" : "text-muted-foreground hover:text-foreground hover:bg-muted"
                    }`}
                  >
                    <m.icon className="h-4 w-4" />
                    {m.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Input */}
            <div className="space-y-3">
              <LabelOS>
                {modo === "definir" ? "Fixar nova quantidade absoluta" : modo === "adicionar" ? "Quantidade de entrada" : "Quantidade de saída"}
              </LabelOS>
              <InputOS
                type="number"
                min="0"
                value={valor}
                onChange={(e) => setValor(e.target.value)}
                placeholder="0"
                className="text-2xl h-14"
                autoFocus
              />
            </div>

            {/* Preview */}
            {valor && !isNaN(parseInt(valor, 10)) && (
              <div className="rounded-xl border border-orange-500/20 bg-orange-500/10 p-4 flex items-center justify-between">
                <span className="text-[10px] font-bold text-orange-400 uppercase tracking-widest">Previsão Final</span>
                {(() => {
                  const qtdAtual = produtoSel.estoque?.quantidade_atual ?? 0;
                  const v = parseInt(valor, 10);
                  const nova = modo === "definir" ? v : modo === "adicionar" ? qtdAtual + v : qtdAtual - v;
                  return (
                    <div className="flex items-center gap-2 font-extrabold text-lg">
                      <span className="text-muted-foreground line-through text-sm">{qtdAtual}</span>
                      <ArrowLeft className="h-4 w-4 text-orange-400 rotate-180" />
                      <span className={nova < 0 ? "text-red-400" : "text-foreground"}>
                        {nova < 0 ? "Inválido" : nova}
                      </span>
                    </div>
                  );
                })()}
              </div>
            )}

          </div>
        )}
      </ModalOS>
    </div>
  );
}
