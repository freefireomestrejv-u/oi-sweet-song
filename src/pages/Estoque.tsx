import { useState } from "react";
import { useAuth } from "@/hooks/useAuth";
import { Navigate, Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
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

// ── Design System ──────────────────────────────────────────

const CardOS = ({ children, className = "", onClick }: {
  children: React.ReactNode;
  className?: string;
  onClick?: () => void;
}) => (
  <div onClick={onClick} className={`rounded-[2rem] p-6 flex flex-col relative overflow-hidden bg-[#141414] border border-white/5 text-white ${className}`}>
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
    default: "bg-[#a3e635] text-zinc-950 hover:bg-[#92cf2f] shadow-[0_0_15px_rgba(163,230,53,0.2)]",
    outline: "border border-white/10 bg-transparent text-white hover:bg-white/5",
    ghost: "text-zinc-400 hover:text-white hover:bg-white/5",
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
    className={`flex h-12 w-full rounded-2xl border border-white/10 bg-[#0a0a0a] px-4 py-2 text-sm font-bold text-white focus:outline-none focus:border-[#a3e635] focus:ring-1 focus:ring-[#a3e635] transition-all ${className}`}
    {...props}
  />
);

const LabelOS = ({ children, className = "" }: { children: React.ReactNode; className?: string }) => (
  <label className={`text-[10px] font-bold uppercase tracking-widest text-zinc-500 mb-2 block ${className}`}>
    {children}
  </label>
);

const BadgeOS = ({ children, variant = "default", className = "" }: {
  children: React.ReactNode;
  variant?: "default" | "success" | "warning" | "danger";
  className?: string;
}) => {
  const variants = {
    default: "bg-white/10 text-zinc-300",
    success: "bg-[#a3e635]/10 text-[#a3e635] border border-[#a3e635]/20",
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
      <div className="bg-[#141414] border border-white/10 rounded-[2rem] w-full max-w-md overflow-hidden flex flex-col shadow-2xl">
        <div className="p-6 border-b border-white/5 flex items-center justify-between bg-black/20">
          <h2 className="text-xl font-bold text-white tracking-tight">{title}</h2>
          <button onClick={onClose} className="p-2 text-zinc-500 hover:text-white transition-colors rounded-full hover:bg-white/5">
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="p-6 space-y-6">{children}</div>
        <div className="p-6 border-t border-white/5 bg-black/20 flex flex-col sm:flex-row justify-end gap-3">
          {footer}
        </div>
      </div>
    </div>
  );
};

// ── Main Component ─────────────────────────────────────────

export default function Estoque() {
  const { usuario, loading } = useAuth();
  const queryClient = useQueryClient();

  const [activeTab, setActiveTab] = useState<"estoque" | "perdas">("estoque");
  const [ajusteOpen, setAjusteOpen] = useState(false);
  const [confirmAjuste, setConfirmAjuste] = useState(false);
  const [produtoSel, setProdutoSel] = useState<ProdutoEstoque | null>(null);
  const [modo, setModo] = useState<AjusteMode>("definir");
  const [valor, setValor] = useState("");

  const { data: produtos = [], isLoading } = useQuery({
    queryKey: ["estoque-produtos"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("produtos")
        .select("id, nome, controla_estoque, estoque_minimo, modo_custo, estoque(quantidade_atual)")
        .or("controla_estoque.eq.true,modo_custo.eq.manual")
        .eq("ativo", true)
        .order("nome");
      if (error) throw error;
      return data as ProdutoEstoque[];
    },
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
    setProdutoSel(p);
    setModo("definir");
    setValor("");
    setAjusteOpen(true);
  };

  if (loading) return (
    <div className="min-h-screen bg-[#0a0a0a] flex items-center justify-center text-zinc-500 font-bold uppercase tracking-widest">
      A Carregar...
    </div>
  );
  if (!usuario) return <Navigate to="/login" replace />;
  if (usuario.tipo !== "admin") return <Navigate to="/" replace />;

  const getStatus = (p: ProdutoEstoque) => {
    const qtd = p.estoque?.quantidade_atual ?? 0;
    if (qtd <= 0) return "critico";
    if (qtd <= p.estoque_minimo) return "baixo";
    return "ok";
  };

  const statusConfig = {
    ok:      { label: "Normal",  icon: CheckCircle,   colorClass: "text-[#a3e635]", badgeVariant: "success" as const },
    baixo:   { label: "Atenção", icon: AlertTriangle, colorClass: "text-amber-400", badgeVariant: "warning" as const },
    critico: { label: "Crítico", icon: XCircle,       colorClass: "text-red-400",   badgeVariant: "danger" as const },
  };

  const stats = {
    ok: produtos.filter((p) => getStatus(p) === "ok").length,
    baixo: produtos.filter((p) => getStatus(p) === "baixo").length,
    critico: produtos.filter((p) => getStatus(p) === "critico").length,
  };

  return (
    <div className="min-h-screen bg-[#0a0a0a] text-zinc-200 font-sans selection:bg-[#a3e635]/30 selection:text-[#a3e635] pb-20">

      {/* ── Header ── */}
      <header className="border-b border-white/5 bg-[#0a0a0a]/80 backdrop-blur-md sticky top-0 z-10 px-6 py-4 flex items-center gap-4">
        <Link to="/">
          <ButtonOS variant="outline" size="icon" className="h-10 w-10 shrink-0 border-white/10 rounded-xl">
            <ArrowLeft className="h-5 w-5" />
          </ButtonOS>
        </Link>
        <div className="flex-1 min-w-0">
          <h1 className="text-xl font-bold text-white tracking-tight">Gestão de Inventário</h1>
          <p className="text-[10px] font-medium text-zinc-500 uppercase tracking-widest mt-0.5">Estoque e Registo de Perdas</p>
        </div>
      </header>

      <main className="max-w-4xl mx-auto p-6 space-y-6">

        {/* ── Tabs ── */}
        <div className="flex gap-2 border-b border-white/10 pb-6 overflow-x-auto">
          {[
            { id: "estoque" as const, label: "Estoque Atual", icon: Package },
            { id: "perdas" as const, label: "Registo de Perdas", icon: AlertTriangle },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`px-5 py-3 rounded-full text-sm font-bold transition-all whitespace-nowrap flex items-center gap-2 ${
                activeTab === tab.id
                  ? "bg-[#a3e635] text-zinc-950"
                  : "bg-[#141414] text-zinc-400 hover:text-white hover:bg-white/5 border border-white/5"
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
              <div className="grid grid-cols-3 gap-4">
                <CardOS className="p-5 justify-center items-center text-center border-[#a3e635]/20 bg-[#a3e635]/5">
                  <p className="text-[10px] text-zinc-400 uppercase tracking-widest font-bold mb-2">Normal</p>
                  <p className="text-3xl font-extrabold text-[#a3e635]">{stats.ok}</p>
                </CardOS>
                <CardOS className="p-5 justify-center items-center text-center border-amber-400/20 bg-amber-400/5">
                  <p className="text-[10px] text-zinc-400 uppercase tracking-widest font-bold mb-2">Atenção</p>
                  <p className="text-3xl font-extrabold text-amber-400">{stats.baixo}</p>
                </CardOS>
                <CardOS className="p-5 justify-center items-center text-center border-red-500/20 bg-red-500/5">
                  <p className="text-[10px] text-red-400/80 uppercase tracking-widest font-bold mb-2">Crítico</p>
                  <p className="text-3xl font-extrabold text-red-400">{stats.critico}</p>
                </CardOS>
              </div>
            )}

            {/* Lista */}
            <CardOS className="p-0 overflow-hidden border-zinc-800 bg-[#141414]/80">
              <div className="p-5 border-b border-white/5 flex justify-between items-center bg-[#141414]">
                <h3 className="text-white font-extrabold tracking-tight flex items-center gap-2">
                  <Package className="h-5 w-5 text-[#a3e635]" />
                  Itens Controlados
                </h3>
              </div>

              <div className="p-2 sm:p-4 space-y-2">
                {isLoading ? (
                  <div className="py-12 flex justify-center">
                    <p className="text-zinc-500 font-bold uppercase tracking-widest text-xs animate-pulse">A Carregar Inventário...</p>
                  </div>
                ) : produtos.length === 0 ? (
                  <div className="text-center py-12 px-4 space-y-4">
                    <div className="w-16 h-16 bg-white/5 rounded-full flex items-center justify-center mx-auto">
                      <Package className="h-8 w-8 text-zinc-600" />
                    </div>
                    <div>
                      <p className="text-base font-extrabold text-white">Inventário Vazio</p>
                      <p className="text-xs font-medium text-zinc-500 mt-2 max-w-sm mx-auto leading-relaxed">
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
                      <div key={p.id} className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-2xl border border-white/5 bg-black/20 p-4 hover:border-white/10 transition-colors group">
                        <div className="flex items-center gap-4 flex-1 min-w-0">
                          <div className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 bg-white/5 border border-white/5 ${cfg.colorClass}`}>
                            <Icon className="h-5 w-5" />
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-bold text-white truncate">{p.nome}</p>
                            <p className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest mt-1">
                              Mínimo exigido: <strong className="text-zinc-400">{p.estoque_minimo}</strong>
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
                            className="h-9 w-9 rounded-xl border-white/10 group-hover:border-[#a3e635]/50 group-hover:text-[#a3e635] transition-colors"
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
        <p className="text-sm font-medium text-zinc-400 leading-relaxed">
          Tem certeza que deseja alterar o estoque de <strong className="text-white">{produtoSel?.nome}</strong>?
          Esta ação será registrada como movimentação manual.
        </p>
      </ModalOS>

      <ModalOS
        open={ajusteOpen}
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
            <div className="rounded-2xl bg-black/20 border border-white/5 p-5">
              <p className="font-extrabold text-white text-lg mb-2 leading-tight">{produtoSel.nome}</p>
              <div className="flex items-center gap-4 text-sm">
                <div>
                  <span className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest block mb-1">Atual</span>
                  <span className="font-extrabold text-[#a3e635]">{produtoSel.estoque?.quantidade_atual ?? 0}</span>
                </div>
                <div className="h-8 w-px bg-white/10" />
                <div>
                  <span className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest block mb-1">Mínimo</span>
                  <span className="font-bold text-white">{produtoSel.estoque_minimo}</span>
                </div>
              </div>
            </div>

            {/* Modo */}
            <div className="space-y-3">
              <LabelOS>Natureza da Operação</LabelOS>
              <div className="grid grid-cols-3 gap-2 bg-[#141414] p-1 rounded-2xl border border-white/5">
                {([
                  { id: "definir" as AjusteMode, label: "Definir", icon: CheckSquare },
                  { id: "adicionar" as AjusteMode, label: "Somar", icon: ArrowUpRight },
                  { id: "subtrair" as AjusteMode, label: "Subtrair", icon: ArrowDownRight },
                ]).map((m) => (
                  <button
                    key={m.id}
                    onClick={() => setModo(m.id)}
                    className={`flex flex-col items-center justify-center gap-1.5 py-3 rounded-xl text-xs font-bold transition-all ${
                      modo === m.id ? "bg-[#a3e635] text-zinc-950 shadow-md" : "text-zinc-400 hover:text-white hover:bg-white/5"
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
              <div className="rounded-xl border border-[#a3e635]/20 bg-[#a3e635]/10 p-4 flex items-center justify-between">
                <span className="text-[10px] font-bold text-[#a3e635] uppercase tracking-widest">Previsão Final</span>
                {(() => {
                  const qtdAtual = produtoSel.estoque?.quantidade_atual ?? 0;
                  const v = parseInt(valor, 10);
                  const nova = modo === "definir" ? v : modo === "adicionar" ? qtdAtual + v : qtdAtual - v;
                  return (
                    <div className="flex items-center gap-2 font-extrabold text-lg">
                      <span className="text-zinc-500 line-through text-sm">{qtdAtual}</span>
                      <ArrowLeft className="h-4 w-4 text-[#a3e635] rotate-180" />
                      <span className={nova < 0 ? "text-red-400" : "text-white"}>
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
