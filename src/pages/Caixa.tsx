import { useState, useEffect } from "react";
import { useAuth } from "@/hooks/useAuth";
import { Navigate, Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useCaixaAtivo } from "@/hooks/useCaixaAtivo";
import { toast } from "sonner";
import { ArrowLeft, Lock, Unlock, DollarSign, CreditCard, Smartphone, Banknote, X, TrendingUp, TrendingDown, CheckCircle2 } from "lucide-react";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { CaixaHistorico } from "@/components/caixa/CaixaHistorico";
import { formatBRL } from "@/utils/format";

const fmt = formatBRL;

// ── Design System ──────────────────────────────────────────

const CardOS = ({ children, className = "", variant = "dark", onClick }: {
  children: React.ReactNode;
  className?: string;
  variant?: "dark" | "accent" | "dashed";
  onClick?: () => void;
}) => {
  const variants = {
    dark: "bg-[#141414] border border-white/5 text-white",
    accent: "bg-[#a3e635]/10 border border-[#a3e635]/20 text-white",
    dashed: "bg-transparent border border-dashed border-white/20 text-white",
  };
  return (
    <div onClick={onClick} className={`rounded-[2rem] p-6 flex flex-col relative overflow-hidden ${variants[variant]} ${className}`}>
      {children}
    </div>
  );
};

const ButtonOS = ({ children, variant = "default", size = "default", className = "", ...props }: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "default" | "outline" | "ghost" | "danger";
  size?: "default" | "lg" | "sm" | "icon";
}) => {
  const base = "inline-flex items-center justify-center font-bold transition-all focus-visible:outline-none disabled:opacity-50 disabled:pointer-events-none rounded-full";
  const sizes = { default: "h-12 px-6 py-2 text-sm", lg: "h-14 px-8 text-base", sm: "h-10 px-5 text-xs", icon: "h-10 w-10" };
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
    className={`flex h-14 w-full rounded-2xl border border-white/10 bg-[#0a0a0a] px-4 py-2 text-lg font-bold text-white focus:outline-none focus:border-[#a3e635] focus:ring-1 focus:ring-[#a3e635] transition-all ${className}`}
    {...props}
  />
);

const LabelOS = ({ children, className = "" }: { children: React.ReactNode; className?: string }) => (
  <label className={`text-[10px] font-bold uppercase tracking-widest text-zinc-500 mb-2 block ${className}`}>
    {children}
  </label>
);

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

export default function Caixa() {
  const { usuario, loading } = useAuth();
  const queryClient = useQueryClient();
  const { data: caixa, isLoading: loadingCaixa } = useCaixaAtivo();

  const [abrirOpen, setAbrirOpen] = useState(false);
  const [valorInicial, setValorInicial] = useState("");
  const [fecharOpen, setFecharOpen] = useState(false);
  const [valorContado, setValorContado] = useState("");

  const { data: nomeAbertura } = useQuery<string | null>({
    queryKey: ["usuario-nome", caixa?.aberto_por],
    enabled: !!caixa?.aberto_por,
    queryFn: async () => {
      const { data } = await supabase
        .from("usuarios")
        .select("nome")
        .eq("id", caixa!.aberto_por)
        .maybeSingle();
      return data?.nome ?? null;
    },
  });

  const { data: historico = [] } = useQuery({
    queryKey: ["caixas-historico", usuario?.estabelecimento_id],
    enabled: !!usuario,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("caixas" as any)
        .select("*")
        .eq("estabelecimento_id", usuario!.estabelecimento_id)
        .eq("status", "fechado")
        .order("fechado_em", { ascending: false })
        .limit(30);
      if (error) throw error;
      return data as any[];
    },
  });

  const { data: usuariosMap } = useQuery<Map<string, string>>({
    queryKey: ["usuarios-map", usuario?.estabelecimento_id],
    enabled: !!usuario,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("usuarios")
        .select("id, nome")
        .eq("estabelecimento_id", usuario!.estabelecimento_id);
      if (error) throw error;
      return new Map((data ?? []).map((u: any) => [u.id, u.nome]));
    },
  });

  useEffect(() => {
    if (!usuario?.estabelecimento_id) return;
    const channel = supabase
      .channel("caixa-realtime")
      .on("postgres_changes", { event: "*", schema: "public", table: "caixas", filter: `estabelecimento_id=eq.${usuario.estabelecimento_id}` }, () => {
        queryClient.invalidateQueries({ queryKey: ["caixa-ativo", usuario.estabelecimento_id] });
        queryClient.invalidateQueries({ queryKey: ["caixas-historico", usuario.estabelecimento_id] });
      })
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [usuario?.estabelecimento_id, queryClient]);

  const abrirMutation = useMutation({
    mutationFn: async (valor: number) => {
      const { error } = await supabase
        .from("caixas" as any)
        .insert({
          estabelecimento_id: usuario!.estabelecimento_id,
          aberto_por: usuario!.id,
          valor_inicial: valor,
          status: "aberto",
        });
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["caixa-ativo"] });
      toast.success("Caixa aberto com sucesso!");
      setAbrirOpen(false);
      setValorInicial("");
    },
    onError: (e: Error) => {
      if (e.message.includes("unique") || e.message.includes("idx_caixas_um_aberto")) {
        toast.error("Já existe um caixa aberto para este estabelecimento.");
      } else {
        toast.error(e.message);
      }
    },
  });

  const fecharMutation = useMutation({
    mutationFn: async ({ caixaId, contado }: { caixaId: string; contado: number }) => {
      const esperado = Number(caixa!.valor_inicial) + Number(caixa!.total_dinheiro);
      const diferenca = contado - esperado;
      const { error } = await supabase
        .from("caixas" as any)
        .update({
          status: "fechado",
          fechado_por: usuario!.id,
          fechado_em: new Date().toISOString(),
          valor_contado_dinheiro: contado,
          diferenca_dinheiro: diferenca,
        })
        .eq("id", caixaId)
        .eq("status", "aberto");
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["caixa-ativo"] });
      toast.success("Caixa fechado com sucesso!");
      setFecharOpen(false);
      setValorContado("");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const handleAbrir = () => {
    const v = parseFloat(valorInicial.replace(",", "."));
    if (isNaN(v) || v < 0) { toast.error("Informe um valor inicial válido"); return; }
    abrirMutation.mutate(v);
  };

  const handleFechar = () => {
    if (!caixa) return;
    const v = parseFloat(valorContado.replace(",", "."));
    if (isNaN(v) || v < 0) { toast.error("Informe o valor contado válido"); return; }
    fecharMutation.mutate({ caixaId: caixa.id, contado: v });
  };

  const esperadoDinheiro = caixa ? Number(caixa.valor_inicial) + Number(caixa.total_dinheiro) : 0;
  const contadoNum = parseFloat(valorContado.replace(",", "."));
  const diferencaPreview = !isNaN(contadoNum) ? contadoNum - esperadoDinheiro : null;

  if (loading || loadingCaixa) return (
    <div className="min-h-screen bg-[#0a0a0a] flex items-center justify-center text-zinc-500 font-bold uppercase tracking-widest">
      A Carregar...
    </div>
  );
  if (!usuario) return <Navigate to="/login" replace />;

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
          <h1 className="text-xl font-bold text-white tracking-tight">Gestão de Caixa</h1>
          <p className="text-[10px] font-medium text-zinc-500 uppercase tracking-widest mt-0.5">Controlo Operacional</p>
        </div>
      </header>

      <main className="max-w-4xl mx-auto p-6 space-y-6">

        {!caixa ? (
          /* ─── SEM CAIXA ABERTO ─── */
          <CardOS variant="dashed" className="items-center text-center py-20 bg-[#141414]/30 border-white/10">
            <div className="w-24 h-24 bg-white/5 rounded-full flex items-center justify-center mb-6">
              <Lock className="h-10 w-10 text-zinc-500" />
            </div>
            <h2 className="text-3xl font-extrabold text-white tracking-tight mb-2">Caixa Fechado</h2>
            <p className="text-sm font-medium text-zinc-400 mb-8 max-w-sm leading-relaxed">
              Não existe nenhuma operação de caixa em andamento. Abra o caixa para começar a registar vendas e comandas.
            </p>
            <ButtonOS size="lg" onClick={() => setAbrirOpen(true)} className="gap-2 px-10">
              <Unlock className="h-5 w-5" /> Abrir Novo Caixa
            </ButtonOS>
          </CardOS>
        ) : (
          /* ─── CAIXA ABERTO (BENTO GRID) ─── */
          <div className="space-y-6">

            {/* Status Header */}
            <CardOS variant="accent" className="flex-row items-center justify-between p-6">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 bg-[#a3e635] rounded-full flex items-center justify-center shadow-[0_0_20px_rgba(163,230,53,0.3)]">
                  <Unlock className="h-6 w-6 text-zinc-950" />
                </div>
                <div>
                  <h2 className="text-xl font-extrabold text-white tracking-tight">Caixa em Operação</h2>
                  <div className="flex items-center gap-2 mt-1 text-[10px] font-bold text-zinc-400 uppercase tracking-widest">
                    <span>{format(new Date(caixa.aberto_em), "dd/MM 'às' HH:mm", { locale: ptBR })}</span>
                    <span className="w-1 h-1 rounded-full bg-zinc-600" />
                    <span>Por {nomeAbertura ?? "—"}</span>
                  </div>
                </div>
              </div>
              <div className="text-right hidden sm:block">
                <p className="text-[10px] font-bold text-[#a3e635] uppercase tracking-widest mb-1">Fundo Inicial</p>
                <p className="text-2xl font-extrabold text-white tracking-tight">{fmt(caixa.valor_inicial)}</p>
              </div>
            </CardOS>

            {/* Grid Vendas */}
            <div>
              <h3 className="text-sm font-extrabold text-white uppercase tracking-widest mb-4 px-1">Vendas Acumuladas</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
                {[
                  { label: "Dinheiro", value: caixa.total_dinheiro, icon: <Banknote className="h-4 w-4 text-[#a3e635]" /> },
                  { label: "Crédito", value: caixa.total_credito, icon: <CreditCard className="h-4 w-4 text-[#3b82f6]" /> },
                  { label: "Débito", value: caixa.total_debito, icon: <CreditCard className="h-4 w-4 text-[#8b5cf6]" /> },
                  { label: "PIX", value: caixa.total_pix, icon: <Smartphone className="h-4 w-4 text-[#fbbf24]" /> },
                ].map(({ label, value, icon }) => (
                  <CardOS key={label} className="p-5 justify-center">
                    <div className="w-8 h-8 bg-white/5 rounded-full flex items-center justify-center mb-3">{icon}</div>
                    <p className="font-extrabold text-white tracking-tight mb-1 whitespace-nowrap" style={{ fontSize: "clamp(1rem, 5vw, 1.5rem)" }}>{fmt(value)}</p>
                    <p className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest">{label}</p>
                  </CardOS>
                ))}
              </div>
            </div>

            {/* Total & Fechar */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <CardOS className="p-6 justify-center bg-[#141414]/80 border-zinc-800">
                <p className="text-[10px] font-bold text-[#a3e635] uppercase tracking-widest mb-2 flex items-center gap-1">
                  <DollarSign className="h-3 w-3" /> Faturação Total
                </p>
                <p className="font-extrabold text-white tracking-tighter whitespace-nowrap" style={{ fontSize: "clamp(1.5rem, 8vw, 3rem)" }}>{fmt(caixa.total_geral)}</p>
              </CardOS>

              <CardOS
                className="p-6 justify-center border-dashed border-red-500/20 bg-red-500/5 hover:bg-red-500/10 transition-colors cursor-pointer"
                onClick={() => { setValorContado(""); setFecharOpen(true); }}
              >
                <div className="flex flex-col items-center text-center">
                  <div className="w-12 h-12 bg-red-500/20 rounded-full flex items-center justify-center mb-4">
                    <Lock className="h-6 w-6 text-red-500" />
                  </div>
                  <h3 className="text-lg font-extrabold text-red-500 tracking-tight mb-1">Encerrar Turno</h3>
                  <p className="text-xs font-medium text-red-400/80">Clique aqui para conferir o dinheiro e fechar o caixa.</p>
                </div>
              </CardOS>
            </div>
          </div>
        )}

        {/* Histórico */}
        <CaixaHistorico historico={historico} usuariosMap={usuariosMap} />

      </main>

      {/* ── Modal: Abrir Caixa ── */}
      <ModalOS
        open={abrirOpen}
        onClose={() => setAbrirOpen(false)}
        title="Abertura de Caixa"
        footer={
          <>
            <ButtonOS variant="ghost" onClick={() => setAbrirOpen(false)}>Cancelar</ButtonOS>
            <ButtonOS onClick={handleAbrir} disabled={abrirMutation.isPending}>
              {abrirMutation.isPending ? "A Abrir..." : "Confirmar Abertura"}
            </ButtonOS>
          </>
        }
      >
        <div className="space-y-2">
          <LabelOS>Fundo de Maneio / Valor Inicial (R$)</LabelOS>
          <InputOS
            type="number"
            min="0"
            step="0.01"
            placeholder="0.00"
            value={valorInicial}
            onChange={(e) => setValorInicial(e.target.value)}
            autoFocus
          />
          <p className="text-[10px] font-medium text-zinc-500 mt-2">Informe o troco ou fundo de caixa disponível para iniciar o turno.</p>
        </div>
      </ModalOS>

      {/* ── Modal: Fechar Caixa ── */}
      <ModalOS
        open={fecharOpen}
        onClose={() => setFecharOpen(false)}
        title="Conferência de Fecho"
        footer={
          <>
            <ButtonOS variant="ghost" onClick={() => setFecharOpen(false)}>Cancelar</ButtonOS>
            <ButtonOS variant="danger" onClick={handleFechar} disabled={fecharMutation.isPending || !valorContado}>
              {fecharMutation.isPending ? "A Fechar..." : "Encerrar Definitivamente"}
            </ButtonOS>
          </>
        }
      >
        {caixa && (
          <div className="space-y-6">

            {/* Resumo */}
            <div className="bg-black/20 border border-white/5 rounded-2xl p-5 space-y-4">
              <div className="flex justify-between items-center text-sm">
                <span className="font-bold text-zinc-500 uppercase tracking-widest text-[10px]">Fundo Inicial</span>
                <span className="font-medium text-white">{fmt(caixa.valor_inicial)}</span>
              </div>
              <div className="flex justify-between items-center text-sm">
                <span className="font-bold text-zinc-500 uppercase tracking-widest text-[10px]">Vendas a Dinheiro</span>
                <span className="font-medium text-white">{fmt(caixa.total_dinheiro)}</span>
              </div>
              <div className="h-px w-full bg-white/5" />
              <div className="flex justify-between items-center">
                <span className="font-bold text-[#a3e635] uppercase tracking-widest text-xs">Esperado em Gaveta</span>
                <span className="font-extrabold text-xl text-[#a3e635]">{fmt(esperadoDinheiro)}</span>
              </div>
            </div>

            {/* Input */}
            <div className="space-y-2">
              <LabelOS>Valor contado em dinheiro (R$)</LabelOS>
              <InputOS
                type="number"
                min="0"
                step="0.01"
                placeholder="0.00"
                value={valorContado}
                onChange={(e) => setValorContado(e.target.value)}
                autoFocus
                className="text-2xl h-16 text-center"
              />
            </div>

            {/* Diferença */}
            {diferencaPreview !== null && (
              <div className={`rounded-xl border p-4 flex items-start gap-3 ${diferencaPreview < 0 ? "border-red-500/20 bg-red-500/10" : diferencaPreview > 0 ? "border-amber-400/20 bg-amber-400/10" : "border-[#a3e635]/20 bg-[#a3e635]/10"}`}>
                {diferencaPreview < 0
                  ? <TrendingDown className="h-5 w-5 text-red-400 shrink-0" />
                  : diferencaPreview > 0
                  ? <TrendingUp className="h-5 w-5 text-amber-400 shrink-0" />
                  : <CheckCircle2 className="h-5 w-5 text-[#a3e635] shrink-0" />}
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] font-bold uppercase tracking-widest text-zinc-300">Diferença</span>
                    <span className={`font-extrabold text-lg leading-none ${diferencaPreview < 0 ? "text-red-400" : diferencaPreview > 0 ? "text-amber-400" : "text-[#a3e635]"}`}>
                      {diferencaPreview >= 0 ? "+" : ""}{fmt(diferencaPreview)}
                    </span>
                  </div>
                  <p className="text-xs font-medium text-zinc-400 mt-1">
                    {diferencaPreview < 0
                      ? "Falta dinheiro na gaveta face ao sistema."
                      : diferencaPreview > 0
                      ? "Existe dinheiro a mais na gaveta face ao sistema."
                      : "Valores perfeitamente alinhados!"}
                  </p>
                </div>
              </div>
            )}

            {/* Outros meios */}
            <div className="pt-2 text-center">
              <p className="text-[10px] font-bold text-zinc-600 uppercase tracking-widest mb-1">Outros meios faturados</p>
              <p className="text-xs font-medium text-zinc-500">
                O sistema registou automaticamente <strong className="text-zinc-300">{fmt(caixa.total_credito)}</strong> em Crédito,{" "}
                <strong className="text-zinc-300">{fmt(caixa.total_debito)}</strong> em Débito e{" "}
                <strong className="text-zinc-300">{fmt(caixa.total_pix)}</strong> em PIX.
              </p>
            </div>

          </div>
        )}
      </ModalOS>
    </div>
  );
}
