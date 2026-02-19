import { useState, useEffect } from "react";
import { useAuth } from "@/hooks/useAuth";
import { Navigate, Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import {
  ArrowLeft, BarChart3, Users, ShoppingBag, CreditCard, Wallet,
  Lock, TrendingUp, TrendingDown, CheckCircle2, ChevronDown, ChevronRight,
  Package, Search, RefreshCw,
} from "lucide-react";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";

// ── Helpers ────────────────────────────────────────────────────────────────

function fmt(val: number) {
  return `R$ ${Number(val).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}
function fmtPercent(val: number) {
  return `${Number(val).toFixed(1)}%`;
}

const today = format(new Date(), "yyyy-MM-dd");

const FORMA_LABEL: Record<string, string> = {
  dinheiro: "Dinheiro", credito: "Crédito", debito: "Débito", pix: "PIX", outros: "Outros",
};

const FORMA_COLOR: Record<string, string> = {
  dinheiro: "#a3e635", credito: "#3b82f6", debito: "#8b5cf6", pix: "#fbbf24", outros: "#71717a",
};

// ── Types ──────────────────────────────────────────────────────────────────

type Resumo = { total_faturado: number; qtd_comandas: number; ticket_medio: number };
type Pagamento = { forma_pagamento: string; total: number; percentual: number };
type Produto = { nome_produto: string; quantidade_total: number; total_faturado: number };
type Atendente = { nome: string; qtd_comandas: number; total_vendido: number; ticket_medio: number };
type UsuarioFiltro = { id: string; nome: string; tipo: string };
type CaixaRelatorio = {
  id: string; aberto_em: string; fechado_em: string;
  valor_inicial: number; total_dinheiro: number; total_credito: number;
  total_debito: number; total_pix: number; total_geral: number;
  diferenca_dinheiro: number | null; valor_contado_dinheiro: number | null;
  nome_aberto_por: string | null; nome_fechado_por: string | null;
};

// ── Design System ──────────────────────────────────────────────────────────

const CardOS = ({ children, className = "", variant = "dark", onClick }: { children: React.ReactNode; className?: string; variant?: "dark" | "green" | "dashed"; onClick?: () => void }) => {
  const variants = {
    dark: "bg-[#141414] border border-white/5 text-white",
    green: "bg-[#a3e635] text-zinc-950",
    dashed: "bg-transparent border border-dashed border-white/20 text-white hover:bg-white/5 transition-colors cursor-pointer",
  };
  return (
    <div onClick={onClick} className={`rounded-[2rem] p-6 flex flex-col relative overflow-hidden ${variants[variant]} ${className}`}>
      {children}
    </div>
  );
};

const ButtonOS = ({ children, variant = "default", size = "default", className = "", ...props }: any) => {
  const base = "inline-flex items-center justify-center font-bold transition-all focus-visible:outline-none disabled:opacity-50 disabled:pointer-events-none rounded-full";
  const sizes: Record<string, string> = { default: "h-12 px-6 py-2 text-sm", sm: "h-9 px-4 text-xs", icon: "h-10 w-10" };
  const variants: Record<string, string> = {
    default: "bg-[#a3e635] text-zinc-950 hover:bg-[#92cf2f] shadow-[0_0_15px_rgba(163,230,53,0.2)]",
    outline: "border border-white/10 bg-transparent text-white hover:bg-white/5",
    ghost: "text-zinc-400 hover:text-white hover:bg-white/5",
  };
  return (
    <button className={`${base} ${sizes[size]} ${variants[variant] ?? variants.default} ${className}`} {...props}>
      {children}
    </button>
  );
};

const BadgeOS = ({ children, variant = "default", className = "" }: { children: React.ReactNode; variant?: "default" | "success" | "warning" | "danger"; className?: string }) => {
  const variants = {
    default: "bg-white/10 text-zinc-300",
    success: "bg-[#a3e635]/20 text-[#a3e635] border border-[#a3e635]/30",
    warning: "bg-amber-400/20 text-amber-400 border border-amber-400/30",
    danger: "bg-red-500/20 text-red-400 border border-red-500/30",
  };
  return (
    <span className={`px-2.5 py-1 text-[10px] uppercase tracking-widest font-bold rounded-md ${variants[variant]} ${className}`}>
      {children}
    </span>
  );
};

const LabelOS = ({ children, className = "" }: { children: React.ReactNode; className?: string }) => (
  <label className={`text-[10px] font-bold uppercase tracking-widest text-zinc-500 mb-2 block ${className}`}>{children}</label>
);

// ── Sub-components ─────────────────────────────────────────────────────────

function PaymentBar({ forma_pagamento, total, percentual }: Pagamento) {
  const label = FORMA_LABEL[forma_pagamento] ?? forma_pagamento;
  const color = FORMA_COLOR[forma_pagamento] ?? "#71717a";
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between text-sm">
        <span className="font-bold text-zinc-200">{label}</span>
        <div className="flex items-center gap-3">
          <span className="text-[10px] font-bold text-zinc-500">{fmtPercent(percentual)}</span>
          <span className="font-extrabold text-white">{fmt(total)}</span>
        </div>
      </div>
      <div className="h-1.5 rounded-full bg-white/5 overflow-hidden">
        <div className="h-full rounded-full transition-all duration-1000" style={{ width: `${percentual}%`, backgroundColor: color }} />
      </div>
    </div>
  );
}

function DiferencaBadgeCaixa({ dif }: { dif: number | null }) {
  if (dif === null) return null;
  if (dif === 0) return (
    <BadgeOS variant="success" className="flex items-center gap-1 shrink-0 !bg-[#a3e635] !text-zinc-950 !border-none">
      <CheckCircle2 className="h-3 w-3" /> Conferido
    </BadgeOS>
  );
  if (dif > 0) return (
    <BadgeOS variant="warning" className="flex items-center gap-1 shrink-0">
      <TrendingUp className="h-3 w-3" /> +{fmt(dif)}
    </BadgeOS>
  );
  return (
    <BadgeOS variant="danger" className="flex items-center gap-1 shrink-0">
      <TrendingDown className="h-3 w-3" /> {fmt(dif)}
    </BadgeOS>
  );
}

function CaixaCard({ cx }: { cx: CaixaRelatorio }) {
  const [expanded, setExpanded] = useState(false);
  const dif = cx.diferenca_dinheiro;
  const esperado = cx.valor_inicial + cx.total_dinheiro;

  return (
    <div
      className={`rounded-2xl border transition-colors cursor-pointer ${expanded ? "bg-[#1a1a1a] border-white/10" : "bg-black/20 border-white/5 hover:border-white/10"}`}
      onClick={() => setExpanded((v) => !v)}
    >
      <div className="flex items-center gap-3 px-5 py-4">
        <div className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${expanded ? "bg-[#a3e635]/10 text-[#a3e635]" : "bg-white/5 text-zinc-500"}`}>
          <Lock className="h-4 w-4" />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-bold text-white">{format(new Date(cx.fechado_em), "dd/MM 'às' HH:mm", { locale: ptBR })}</p>
          {cx.nome_fechado_por && <p className="text-[10px] text-zinc-500 font-bold uppercase tracking-widest mt-0.5">Por {cx.nome_fechado_por}</p>}
        </div>
        <DiferencaBadgeCaixa dif={dif} />
        {expanded ? <ChevronDown className="h-4 w-4 text-zinc-500 shrink-0 ml-2" /> : <ChevronRight className="h-4 w-4 text-zinc-500 shrink-0 ml-2" />}
      </div>

      {expanded && (
        <div className="px-5 pb-5 space-y-4" onClick={(e) => e.stopPropagation()}>
          <div className="h-px w-full bg-white/5" />
          <div className="grid grid-cols-2 gap-4 text-sm">
            <div><p className="text-[10px] text-zinc-500 uppercase tracking-widest font-bold">Aberto por</p><p className="font-medium text-white">{cx.nome_aberto_por ?? "Sistema"}</p></div>
            <div><p className="text-[10px] text-zinc-500 uppercase tracking-widest font-bold">Abertura</p><p className="font-medium text-white">{format(new Date(cx.aberto_em), "dd/MM 'às' HH:mm", { locale: ptBR })}</p></div>
          </div>
          <div className="h-px w-full bg-white/5" />
          <div className="grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
            {[
              ["Fundo Inicial", fmt(cx.valor_inicial)],
              ["Dinheiro", fmt(cx.total_dinheiro)],
              ["Crédito", fmt(cx.total_credito)],
              ["Débito", fmt(cx.total_debito)],
              ["PIX", fmt(cx.total_pix)],
            ].map(([label, value]) => (
              <div key={label} className="flex justify-between items-center text-zinc-400">
                <span>{label}</span><span className="font-medium text-white">{value}</span>
              </div>
            ))}
            <div className="flex justify-between items-center col-span-2 pt-2 mt-1 border-t border-white/5">
              <span className="text-[10px] text-[#a3e635] uppercase tracking-widest font-bold">Total Geral</span>
              <span className="font-extrabold text-lg text-[#a3e635]">{fmt(cx.total_geral)}</span>
            </div>
          </div>
          <div className="h-px w-full bg-white/5" />
          <div className="grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
            <div className="flex justify-between items-center"><span className="text-zinc-400">Esperado Caixa</span><span className="font-medium text-white">{fmt(esperado)}</span></div>
            {cx.valor_contado_dinheiro != null && (
              <div className="flex justify-between items-center"><span className="text-zinc-400">Valor Contado</span><span className="font-medium text-white">{fmt(cx.valor_contado_dinheiro)}</span></div>
            )}
            {dif != null && (
              <div className="flex justify-between items-center col-span-2 pt-2 mt-1 border-t border-white/5">
                <span className="text-[10px] text-zinc-500 uppercase tracking-widest font-bold">Diferença Final</span>
                <span className={`font-extrabold text-lg ${dif < 0 ? "text-red-400" : dif > 0 ? "text-amber-400" : "text-[#a3e635]"}`}>
                  {dif >= 0 ? "+" : ""}{fmt(dif)}
                </span>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

// ── Main ───────────────────────────────────────────────────────────────────

export default function Relatorios() {
  const { usuario, loading } = useAuth();

  const [dataInicio, setDataInicio] = useState(today);
  const [dataFim, setDataFim] = useState(today);
  const [filtroUsuarioId, setFiltroUsuarioId] = useState<string>("todos");
  const [isLoading, setIsLoading] = useState(false);
  const [gerado, setGerado] = useState(false);

  const [usuarios, setUsuarios] = useState<UsuarioFiltro[]>([]);
  const [resumo, setResumo] = useState<Resumo | null>(null);
  const [pagamentos, setPagamentos] = useState<Pagamento[]>([]);
  const [produtos, setProdutos] = useState<Produto[]>([]);
  const [atendentes, setAtendentes] = useState<Atendente[]>([]);
  const [caixas, setCaixas] = useState<CaixaRelatorio[]>([]);

  useEffect(() => {
    supabase.from("usuarios").select("id, nome, tipo").eq("ativo", true).order("nome").then(({ data }) => {
      if (data) setUsuarios(data as UsuarioFiltro[]);
    });
  }, []);

  if (loading) return (
    <div className="min-h-screen bg-[#0a0a0a] flex items-center justify-center">
      <RefreshCw className="h-8 w-8 animate-spin text-[#a3e635]" />
    </div>
  );
  if (!usuario) return <Navigate to="/login" replace />;

  const handleGerar = async () => {
    if (!dataInicio || !dataFim) { toast.error("Informe o período completo."); return; }
    if (dataInicio > dataFim) { toast.error("A data inicial não pode ser posterior à data final."); return; }

    const usuarioIdParam = filtroUsuarioId === "todos" ? null : filtroUsuarioId;
    setIsLoading(true);
    try {
      const [r1, r2, r3, r4, r5] = await Promise.all([
        supabase.rpc("get_relatorio_resumo", { p_data_inicio: dataInicio, p_data_fim: dataFim, p_usuario_id: usuarioIdParam }),
        supabase.rpc("get_relatorio_pagamentos", { p_data_inicio: dataInicio, p_data_fim: dataFim, p_usuario_id: usuarioIdParam }),
        supabase.rpc("get_relatorio_produtos", { p_data_inicio: dataInicio, p_data_fim: dataFim, p_usuario_id: usuarioIdParam }),
        supabase.rpc("get_relatorio_atendentes", { p_data_inicio: dataInicio, p_data_fim: dataFim, p_usuario_id: usuarioIdParam }),
        supabase.rpc("get_relatorio_caixa", { p_data_inicio: dataInicio, p_data_fim: dataFim }),
      ]);

      if (r1.error) throw r1.error;
      if (r2.error) throw r2.error;
      if (r3.error) throw r3.error;
      if (r4.error) throw r4.error;
      if (r5.error) throw r5.error;

      const resumoRow = (r1.data as any[])?.[0];
      setResumo(resumoRow ? { total_faturado: Number(resumoRow.total_faturado ?? 0), qtd_comandas: Number(resumoRow.qtd_comandas ?? 0), ticket_medio: Number(resumoRow.ticket_medio ?? 0) } : { total_faturado: 0, qtd_comandas: 0, ticket_medio: 0 });
      setPagamentos(((r2.data as any[]) ?? []).map((p) => ({ forma_pagamento: p.forma_pagamento, total: Number(p.total), percentual: Number(p.percentual) })));
      setProdutos(((r3.data as any[]) ?? []).map((p) => ({ nome_produto: p.nome_produto, quantidade_total: Number(p.quantidade_total), total_faturado: Number(p.total_faturado) })));
      setAtendentes(((r4.data as any[]) ?? []).map((a) => ({ nome: a.nome, qtd_comandas: Number(a.qtd_comandas), total_vendido: Number(a.total_vendido), ticket_medio: Number(a.ticket_medio) })));
      setCaixas(((r5.data as any[]) ?? []).map((c) => ({
        id: c.id, aberto_em: c.aberto_em, fechado_em: c.fechado_em,
        valor_inicial: Number(c.valor_inicial), total_dinheiro: Number(c.total_dinheiro),
        total_credito: Number(c.total_credito), total_debito: Number(c.total_debito),
        total_pix: Number(c.total_pix), total_geral: Number(c.total_geral),
        diferenca_dinheiro: c.diferenca_dinheiro != null ? Number(c.diferenca_dinheiro) : null,
        valor_contado_dinheiro: c.valor_contado_dinheiro != null ? Number(c.valor_contado_dinheiro) : null,
        nome_aberto_por: c.nome_aberto_por ?? null, nome_fechado_por: c.nome_fechado_por ?? null,
      })));
      setGerado(true);
    } catch (err: any) {
      toast.error(err.message ?? "Erro ao gerar relatório.");
    } finally {
      setIsLoading(false);
    }
  };

  const periodoLabel = dataInicio === dataFim
    ? format(new Date(dataInicio + "T12:00:00"), "dd/MM/yyyy", { locale: ptBR })
    : `${format(new Date(dataInicio + "T12:00:00"), "dd/MM/yyyy", { locale: ptBR })} até ${format(new Date(dataFim + "T12:00:00"), "dd/MM/yyyy", { locale: ptBR })}`;

  return (
    <div className="min-h-screen bg-[#0a0a0a] text-zinc-200 font-sans selection:bg-[#a3e635]/30 selection:text-[#a3e635] pb-20">

      {/* Header */}
      <header className="border-b border-white/5 bg-[#0a0a0a]/80 backdrop-blur-md sticky top-0 z-10 px-6 py-4 flex items-center gap-4">
        <Link to="/">
          <ButtonOS variant="outline" size="icon" className="h-10 w-10 shrink-0 border-white/10 rounded-xl">
            <ArrowLeft className="h-5 w-5" />
          </ButtonOS>
        </Link>
        <div className="flex-1 min-w-0">
          <h1 className="text-xl font-bold text-white tracking-tight">Centro de Relatórios</h1>
          <p className="text-[10px] font-medium text-zinc-500 uppercase tracking-widest mt-0.5">Análises e Exportações</p>
        </div>
      </header>

      <main className="max-w-5xl mx-auto p-6 space-y-6">

        {/* Banner: Projeção por Estoque */}
        <Link to="/projecao-estoque" className="block">
          <CardOS variant="dashed" className="p-5 flex-row items-center gap-4 group">
            <div className="w-12 h-12 rounded-full border border-[#a3e635]/20 bg-[#a3e635]/10 flex items-center justify-center shrink-0 group-hover:bg-[#a3e635]/20 transition-colors">
              <Package className="h-5 w-5 text-[#a3e635]" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-base font-extrabold text-white tracking-tight">Projeção por Estoque</p>
              <p className="text-sm font-medium text-zinc-500">Veja o seu potencial de lucro com base nos insumos atuais no inventário.</p>
            </div>
            <ChevronRight className="h-5 w-5 text-zinc-600 group-hover:text-white transition-colors" />
          </CardOS>
        </Link>

        {/* Filtros */}
        <CardOS className="p-6">
          <div className="flex items-center gap-2 mb-6">
            <Search className="h-5 w-5 text-zinc-500" />
            <h3 className="text-white font-extrabold text-lg tracking-tight">Filtros do Relatório</h3>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
            <div>
              <LabelOS>Data Inicial</LabelOS>
              <input type="date" value={dataInicio} onChange={(e) => setDataInicio(e.target.value)}
                className="flex h-12 w-full rounded-2xl border border-white/10 bg-black/20 px-4 py-2 text-sm font-bold text-white focus:outline-none focus:border-[#a3e635] transition-all"
                style={{ colorScheme: "dark" }} />
            </div>
            <div>
              <LabelOS>Data Final</LabelOS>
              <input type="date" value={dataFim} onChange={(e) => setDataFim(e.target.value)}
                className="flex h-12 w-full rounded-2xl border border-white/10 bg-black/20 px-4 py-2 text-sm font-bold text-white focus:outline-none focus:border-[#a3e635] transition-all"
                style={{ colorScheme: "dark" }} />
            </div>
            {usuarios.length > 0 && (
              <div>
                <LabelOS>Atendente</LabelOS>
                <select
                  value={filtroUsuarioId}
                  onChange={(e) => setFiltroUsuarioId(e.target.value)}
                  className="flex h-12 w-full rounded-2xl border border-white/10 bg-black/20 px-4 py-2 text-sm font-bold text-white focus:outline-none focus:border-[#a3e635] transition-all appearance-none"
                  style={{ backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' fill='none' viewBox='0 0 20 20'%3E%3Cpath stroke='%2371717a' stroke-linecap='round' stroke-linejoin='round' stroke-width='1.5' d='M6 8l4 4 4-4'/%3E%3C/svg%3E")`, backgroundPosition: "right 0.5rem center", backgroundRepeat: "no-repeat", backgroundSize: "1.5em 1.5em" }}
                >
                  <option value="todos" className="bg-[#141414]">Todos os atendentes</option>
                  {usuarios.map((u) => (
                    <option key={u.id} value={u.id} className="bg-[#141414]">{u.nome} {u.tipo === "admin" ? "(Admin)" : ""}</option>
                  ))}
                </select>
              </div>
            )}
          </div>

          <ButtonOS className="w-full h-14 text-base tracking-wide" onClick={handleGerar} disabled={isLoading}>
            {isLoading ? <RefreshCw className="h-5 w-5 animate-spin" /> : "Gerar Relatório"}
          </ButtonOS>
        </CardOS>

        {/* Resultados */}
        {gerado && resumo && (
          <div className="space-y-6">

            <div className="flex items-center justify-center gap-2 text-zinc-500">
              <div className="h-px w-8 bg-white/10" />
              <p className="text-[10px] font-bold uppercase tracking-widest text-center">
                Dados de: <strong className="text-white">{periodoLabel}</strong>
              </p>
              <div className="h-px w-8 bg-white/10" />
            </div>

            {/* 1. Resumo */}
            {resumo.qtd_comandas === 0 ? (
              <CardOS className="p-6 items-center justify-center text-center">
                <p className="text-zinc-500 font-medium">Nenhuma comanda fechada no período.</p>
              </CardOS>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <CardOS variant="green" className="p-6 justify-center">
                  <div className="w-10 h-10 bg-black/5 rounded-full flex items-center justify-center border border-black/10 mb-4">
                    <BarChart3 className="h-5 w-5 opacity-80" />
                  </div>
                  <p className="text-[10px] font-bold uppercase tracking-widest opacity-70 mb-1">Total Faturado</p>
                  <h2 className="text-4xl font-extrabold tracking-tighter leading-none">{fmt(resumo.total_faturado)}</h2>
                </CardOS>
                <CardOS className="p-6 justify-center">
                  <div className="w-10 h-10 bg-white/5 rounded-full flex items-center justify-center mb-4">
                    <ShoppingBag className="h-5 w-5 text-zinc-400" />
                  </div>
                  <p className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest mb-1">Comandas</p>
                  <h2 className="text-4xl font-extrabold text-white tracking-tighter leading-none">{resumo.qtd_comandas}</h2>
                </CardOS>
                <CardOS className="p-6 justify-center">
                  <div className="w-10 h-10 bg-white/5 rounded-full flex items-center justify-center mb-4">
                    <CreditCard className="h-5 w-5 text-zinc-400" />
                  </div>
                  <p className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest mb-1">Ticket Médio</p>
                  <h2 className="text-4xl font-extrabold text-white tracking-tighter leading-none">{fmt(resumo.ticket_medio)}</h2>
                </CardOS>
              </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {/* 2. Pagamentos */}
              {pagamentos.length > 0 && (
                <CardOS className="p-6">
                  <div className="flex items-center gap-2 mb-6 border-b border-white/5 pb-4">
                    <Wallet className="h-5 w-5 text-[#a3e635]" />
                    <h3 className="text-white font-extrabold text-lg tracking-tight">Formas de Pagamento</h3>
                  </div>
                  <div className="space-y-5">
                    {pagamentos.map((p) => <PaymentBar key={p.forma_pagamento} {...p} />)}
                  </div>
                </CardOS>
              )}

              {/* 3. Produtos */}
              {produtos.length > 0 && (
                <CardOS className="p-0 overflow-hidden flex flex-col">
                  <div className="p-6 border-b border-white/5 flex items-center gap-2 bg-[#141414]">
                    <Package className="h-5 w-5 text-[#a3e635]" />
                    <h3 className="text-white font-extrabold text-lg tracking-tight">Produtos Mais Vendidos</h3>
                  </div>
                  <table className="w-full text-sm text-left">
                    <thead className="text-[10px] text-zinc-500 uppercase tracking-widest bg-white/5">
                      <tr>
                        <th className="py-3 px-6 font-bold">Produto</th>
                        <th className="py-3 px-4 font-bold text-right">Qtd</th>
                        <th className="py-3 px-6 font-bold text-right">Total</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/5">
                      {produtos.map((p, i) => (
                        <tr key={p.nome_produto} className="hover:bg-white/[0.02] transition-colors">
                          <td className="py-3 px-6 font-bold text-zinc-200 max-w-[180px] truncate">
                            <span className="text-[10px] text-zinc-600 mr-2">{i + 1}.</span>{p.nome_produto}
                          </td>
                          <td className="py-3 px-4 text-right tabular-nums text-zinc-400 font-medium">{p.quantidade_total}</td>
                          <td className="py-3 px-6 text-right tabular-nums text-white font-extrabold">{fmt(p.total_faturado)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </CardOS>
              )}
            </div>

            {/* 4. Atendentes */}
            {atendentes.length > 0 && (
              <CardOS className="p-0 overflow-hidden">
                <div className="p-6 border-b border-white/5 flex items-center gap-2 bg-[#141414]">
                  <Users className="h-5 w-5 text-[#a3e635]" />
                  <h3 className="text-white font-extrabold text-lg tracking-tight">Performance por Atendente</h3>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm text-left">
                    <thead className="text-[10px] text-zinc-500 uppercase tracking-widest bg-white/5">
                      <tr>
                        <th className="py-3 px-6 font-bold">Equipa</th>
                        <th className="py-3 px-4 font-bold text-right">Comandas</th>
                        <th className="py-3 px-4 font-bold text-right">Ticket Médio</th>
                        <th className="py-3 px-6 font-bold text-right text-[#a3e635]">Venda Total</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/5">
                      {atendentes.map((a) => (
                        <tr key={a.nome} className="hover:bg-white/[0.02] transition-colors">
                          <td className="py-4 px-6 font-bold text-white">{a.nome}</td>
                          <td className="py-4 px-4 text-right tabular-nums text-zinc-400">{a.qtd_comandas}</td>
                          <td className="py-4 px-4 text-right tabular-nums text-zinc-400">{fmt(a.ticket_medio)}</td>
                          <td className="py-4 px-6 text-right tabular-nums text-[#a3e635] font-extrabold">{fmt(a.total_vendido)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </CardOS>
            )}

            {/* 5. Caixas */}
            {caixas.length > 0 && (
              <CardOS className="p-6">
                <div className="flex items-center gap-2 mb-6">
                  <Lock className="h-5 w-5 text-zinc-400" />
                  <h3 className="text-white font-extrabold text-lg tracking-tight">Registos de Caixa</h3>
                </div>
                <div className="space-y-3">
                  {caixas.map((cx) => <CaixaCard key={cx.id} cx={cx} />)}
                </div>
              </CardOS>
            )}

          </div>
        )}
      </main>
    </div>
  );
}
