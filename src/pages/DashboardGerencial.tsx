import { useState, useEffect, useCallback } from "react";
import { useAuth } from "@/hooks/useAuth";
import { useUnidades } from "@/hooks/useUnidades";
import { Navigate, Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { AlertasValidade } from "@/components/validade/AlertasValidade";
import {
  ArrowLeft, ArrowDown, TrendingUp, TrendingDown, Wallet, ShoppingBag, Clock,
  XCircle, CreditCard, BarChart2, RefreshCw, Receipt, Minus,
  AlertTriangle, CalendarDays,
} from "lucide-react";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell } from "recharts";
import { format, subDays } from "date-fns";
import { getDataBrasilia } from "@/utils/dataBrasilia";
import { ptBR } from "date-fns/locale";

// ── Helpers ────────────────────────────────────────────────────────────────
import { formatBRL } from "@/utils/format";
const fmt = formatBRL;
function fmtPct(val: number) {
  return `${Number(val).toFixed(1)}%`;
}
const todayStr = () => format(getDataBrasilia(), "yyyy-MM-dd");

const PERIODO_OPTIONS = [
  { label: "Hoje", value: "hoje" },
  { label: "Ontem", value: "ontem" },
  { label: "Últimos 7 dias", value: "7dias" },
  { label: "Últimos 30 dias", value: "30dias" },
  { label: "Personalizado", value: "custom" },
];

const FORMA_LABEL: Record<string, string> = {
  dinheiro: "Dinheiro", credito: "Crédito", debito: "Débito", pix: "PIX", outros: "Outros",
};

const FORMA_COLOR: Record<string, string> = {
  dinheiro: "#a3e635", credito: "#3b82f6", debito: "#8b5cf6", pix: "#fbbf24", outros: "#71717a",
};

// ── Types ──────────────────────────────────────────────────────────────────

type Resumo = { total_vendido: number; total_recebido: number; total_aberto: number; ticket_medio: number; qtd_comandas: number };
type ConfigImposto = { tipo_imposto: string | null; percentual_imposto: number; valor_das: number };
type ProdutoRow = { nome_produto: string; quantidade_total: number; total_faturado: number; percentual: number };
type PagamentoRow = { forma_pagamento: string; total: number; percentual: number };
type HoraPicoRow = { hora: string; total: number };
type CancelamentoData = { total_itens: number; valor_total: number; produto_mais_cancelado: string; percentual: number };
type CaixaRow = {
  id: string; aberto_em: string; fechado_em: string | null;
  nome_aberto_por: string | null; nome_fechado_por: string | null;
  valor_inicial: number; total_geral: number; total_dinheiro: number;
  valor_contado_dinheiro: number | null; diferenca_dinheiro: number | null; status: string;
};

// ── Design System ──────────────────────────────────────────────────────────

const CardOS = ({ children, className = "", variant = "dark" }: { children: React.ReactNode; className?: string; variant?: "dark" | "green" | "outline" }) => {
  const variants = {
    dark: "bg-[#141414] border border-white/5 text-white",
    green: "bg-[#a3e635] text-zinc-950",
    outline: "bg-transparent border border-white/10 text-white",
  };
  return (
    <div className={`rounded-[2rem] p-6 flex flex-col relative overflow-hidden w-full min-w-0 ${variants[variant]} ${className}`}>
      {children}
    </div>
  );
};

const ButtonOS = ({ children, variant = "default", size = "default", className = "", ...props }: any) => {
  const base = "inline-flex items-center justify-center font-bold transition-colors focus-visible:outline-none disabled:opacity-50 disabled:pointer-events-none rounded-full";
  const sizes: Record<string, string> = { default: "h-11 px-6 py-2", sm: "h-9 px-5 text-xs", icon: "h-10 w-10" };
  const variants: Record<string, string> = {
    default: "bg-[#a3e635] text-zinc-950 hover:bg-[#92cf2f]",
    outline: "border border-white/10 bg-transparent text-white hover:bg-white/5",
    ghost: "text-zinc-400 hover:text-white hover:bg-white/5",
  };
  return (
    <button className={`${base} ${sizes[size]} ${variants[variant] ?? variants.default} ${className}`} {...props}>
      {children}
    </button>
  );
};

const BadgeOS = ({ children, variant = "default", className = "" }: { children: React.ReactNode; variant?: "default" | "success" | "danger"; className?: string }) => {
  const variants = {
    default: "bg-white/10 text-zinc-300",
    success: "bg-[#a3e635]/20 text-[#a3e635] border border-[#a3e635]/30",
    danger: "bg-red-500/20 text-red-400 border border-red-500/30",
  };
  return (
    <span className={`px-3 py-1 text-[10px] uppercase tracking-widest font-bold rounded-full ${variants[variant]} ${className}`}>
      {children}
    </span>
  );
};

// ── Sub-components ─────────────────────────────────────────────────────────

function PaymentBar({ forma_pagamento, total, percentual }: PagamentoRow) {
  const label = FORMA_LABEL[forma_pagamento] ?? forma_pagamento;
  const color = FORMA_COLOR[forma_pagamento] ?? "#71717a";
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between text-sm">
        <span className="font-bold text-zinc-200">{label}</span>
        <div className="flex items-center gap-3">
          <span className="text-xs font-bold text-zinc-500">{fmtPct(percentual)}</span>
          <span className="font-extrabold text-white">{fmt(total)}</span>
        </div>
      </div>
      <div className="h-2 rounded-full bg-white/5 overflow-hidden">
        <div className="h-full rounded-full transition-all duration-1000" style={{ width: `${percentual}%`, backgroundColor: color }} />
      </div>
    </div>
  );
}

// ── Main ───────────────────────────────────────────────────────────────────

export default function DashboardGerencial() {
  const { usuario, loading } = useAuth();
  const { estabelecimentoAtivoId } = useUnidades();

  const [periodo, setPeriodo] = useState("hoje");
  const [dataInicio, setDataInicio] = useState(todayStr());
  const [dataFim, setDataFim] = useState(todayStr());
  const [isLoading, setIsLoading] = useState(false);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);

  const [resumo, setResumo] = useState<Resumo | null>(null);
  const [produtos, setProdutos] = useState<ProdutoRow[]>([]);
  const [pagamentos, setPagamentos] = useState<PagamentoRow[]>([]);
  const [horasPico, setHorasPico] = useState<HoraPicoRow[]>([]);
  const [cancelamentos, setCancelamentos] = useState<CancelamentoData | null>(null);
  const [caixas, setCaixas] = useState<CaixaRow[]>([]);
  const [configImposto, setConfigImposto] = useState<ConfigImposto | null>(null);
  const [gastosTotal, setGastosTotal] = useState(0);
  const [totalPerdasPeriodo, setTotalPerdasPeriodo] = useState(0);

  useEffect(() => {
    const t = todayStr();
    if (periodo === "hoje") { setDataInicio(t); setDataFim(t); }
    else if (periodo === "ontem") { const y = format(subDays(new Date(), 1), "yyyy-MM-dd"); setDataInicio(y); setDataFim(y); }
    else if (periodo === "7dias") { setDataInicio(format(subDays(new Date(), 6), "yyyy-MM-dd")); setDataFim(t); }
    else if (periodo === "30dias") { setDataInicio(format(subDays(new Date(), 29), "yyyy-MM-dd")); setDataFim(t); }
  }, [periodo]);

  const fetchData = useCallback(async () => {
    if (!dataInicio || !dataFim || !estabelecimentoAtivoId) return;
    setIsLoading(true);
    try {
      const ini = dataInicio;
      const fim = dataFim;
      const estabId = estabelecimentoAtivoId;

      const [
        rResumo, rPagamentos, rProdutos, rCaixas, rItensTotal, rCancelados,
        rHoras, rAberto, rCfgImposto, rGastosFixos, rGastosVariaveis, rPerdas,
      ] = await Promise.all([
        supabase.rpc("get_relatorio_resumo", { p_data_inicio: ini, p_data_fim: fim }),
        supabase.rpc("get_relatorio_pagamentos", { p_data_inicio: ini, p_data_fim: fim }),
        supabase.rpc("get_relatorio_produtos", { p_data_inicio: ini, p_data_fim: fim }),
        supabase.from("caixas").select("id, aberto_em, fechado_em, valor_inicial, total_geral, total_dinheiro, valor_contado_dinheiro, diferenca_dinheiro, status, aberto_por, fechado_por").eq("estabelecimento_id", estabId).gte("aberto_em", ini + "T00:00:00").lte("aberto_em", fim + "T23:59:59").order("aberto_em", { ascending: false }),
        supabase.from("comanda_itens").select("subtotal, quantidade, comanda_id, comandas!inner(estabelecimento_id)").eq("status_item", "concluido").eq("comandas.estabelecimento_id", estabId),
        supabase.from("comanda_itens").select("subtotal, quantidade, nome_produto, comanda_id, comandas!inner(estabelecimento_id)").eq("status_item", "cancelado").eq("comandas.estabelecimento_id", estabId),
        supabase.from("comandas").select("closed_at, valor_total").eq("estabelecimento_id", estabId).eq("status", "fechada").gte("closed_at", ini + "T00:00:00").lte("closed_at", fim + "T23:59:59"),
        supabase.from("comandas").select("valor_total, valor_pago").eq("estabelecimento_id", estabId).eq("status", "aberta"),
        supabase.from("configuracoes_financeiras").select("tipo_imposto, percentual_imposto, valor_das").eq("estabelecimento_id", estabId).maybeSingle(),
        supabase.from("gastos_fixos").select("valor").eq("estabelecimento_id", estabId).eq("ativo", true),
        supabase.from("gastos_variaveis").select("valor").eq("estabelecimento_id", estabId).gte("created_at", ini + "T00:00:00").lte("created_at", fim + "T23:59:59"),
        supabase.from("perdas").select("valor_total_custo").eq("estabelecimento_id", estabId).gte("created_at", ini + "T00:00:00").lte("created_at", fim + "T23:59:59"),
      ]);

      const resumoRow = (rResumo.data as any[])?.[0];
      const totalVendido = Number(resumoRow?.total_faturado ?? 0);
      const qtdComandas = Number(resumoRow?.qtd_comandas ?? 0);
      const ticketMedio = Number(resumoRow?.ticket_medio ?? 0);
      const totalRecebido = ((rPagamentos.data as any[]) ?? []).reduce((acc: number, p: any) => acc + Number(p.total ?? 0), 0);
      const totalAberto = ((rAberto.data as any[]) ?? []).reduce((acc: number, c: any) => acc + Math.max(0, Number(c.valor_total ?? 0) - Number(c.valor_pago ?? 0)), 0);
      setResumo({ total_vendido: totalVendido, total_recebido: totalRecebido, total_aberto: totalAberto, ticket_medio: ticketMedio, qtd_comandas: qtdComandas });

      setPagamentos(((rPagamentos.data as any[]) ?? []).map((p: any) => ({ forma_pagamento: p.forma_pagamento, total: Number(p.total), percentual: Number(p.percentual) })));

      const prods = ((rProdutos.data as any[]) ?? []);
      const totalFaturadoProd = prods.reduce((a: number, p: any) => a + Number(p.total_faturado ?? 0), 0);
      setProdutos(prods.map((p: any) => ({ nome_produto: p.nome_produto, quantidade_total: Number(p.quantidade_total), total_faturado: Number(p.total_faturado), percentual: totalFaturadoProd > 0 ? (Number(p.total_faturado) / totalFaturadoProd) * 100 : 0 })));

      const horaMap: Record<string, number> = {};
      ((rHoras.data as any[]) ?? []).forEach((c: any) => { if (!c.closed_at) return; const h = format(new Date(c.closed_at), "HH:00"); horaMap[h] = (horaMap[h] ?? 0) + Number(c.valor_total ?? 0); });
      setHorasPico(Object.entries(horaMap).sort((a, b) => a[0].localeCompare(b[0])).map(([hora, total]) => ({ hora, total })));

      const cancelados = (rCancelados.data as any[]) ?? [];
      const totalItensCanc = cancelados.reduce((a: number, i: any) => a + Number(i.quantidade ?? 1), 0);
      const valorTotalCanc = cancelados.reduce((a: number, i: any) => a + Number(i.subtotal ?? 0), 0);
      const cancProdMap: Record<string, number> = {};
      cancelados.forEach((i: any) => { cancProdMap[i.nome_produto] = (cancProdMap[i.nome_produto] ?? 0) + Number(i.quantidade ?? 1); });
      const maisCanc = Object.entries(cancProdMap).sort((a, b) => b[1] - a[1])[0]?.[0] ?? "—";
      const totalItensNaoCanc = ((rItensTotal.data as any[]) ?? []).reduce((a: number, i: any) => a + Number(i.quantidade ?? 0), 0);
      setCancelamentos({ total_itens: totalItensCanc, valor_total: valorTotalCanc, produto_mais_cancelado: maisCanc, percentual: totalItensNaoCanc + totalItensCanc > 0 ? (totalItensCanc / (totalItensNaoCanc + totalItensCanc)) * 100 : 0 });

      const cfgImp = rCfgImposto.data as any;
      setConfigImposto(cfgImp ? { tipo_imposto: cfgImp.tipo_imposto ?? null, percentual_imposto: Number(cfgImp.percentual_imposto ?? 0), valor_das: Number(cfgImp.valor_das ?? 0) } : null);

      const totalFixos = ((rGastosFixos.data as any[]) ?? []).reduce((a: number, g: any) => a + Number(g.valor ?? 0), 0);
      const totalVariaveis = ((rGastosVariaveis.data as any[]) ?? []).reduce((a: number, g: any) => a + Number(g.valor ?? 0), 0);
      const totalPerdas = ((rPerdas.data as any[]) ?? []).reduce((a: number, p: any) => a + Number(p.valor_total_custo ?? 0), 0);
      setGastosTotal(totalFixos + totalVariaveis + totalPerdas);
      setTotalPerdasPeriodo(totalPerdas);

      const caixasRaw = (rCaixas.data as any[]) ?? [];
      const userIds = [...new Set([...caixasRaw.map((c: any) => c.aberto_por).filter(Boolean), ...caixasRaw.map((c: any) => c.fechado_por).filter(Boolean)])];
      let usuariosMap: Record<string, string> = {};
      if (userIds.length > 0) {
        const { data: usrs } = await supabase.from("usuarios").select("id, nome").in("id", userIds);
        (usrs ?? []).forEach((u: any) => { usuariosMap[u.id] = u.nome; });
      }
      setCaixas(caixasRaw.map((c: any) => ({ id: c.id, aberto_em: c.aberto_em, fechado_em: c.fechado_em, nome_aberto_por: usuariosMap[c.aberto_por] ?? null, nome_fechado_por: c.fechado_por ? (usuariosMap[c.fechado_por] ?? null) : null, valor_inicial: Number(c.valor_inicial ?? 0), total_geral: Number(c.total_geral ?? 0), total_dinheiro: Number(c.total_dinheiro ?? 0), valor_contado_dinheiro: c.valor_contado_dinheiro != null ? Number(c.valor_contado_dinheiro) : null, diferenca_dinheiro: c.diferenca_dinheiro != null ? Number(c.diferenca_dinheiro) : null, status: c.status })));

      setLastUpdated(new Date());
    } catch (err: any) {
      console.error("Erro ao buscar dados:", err);
    } finally {
      setIsLoading(false);
    }
  }, [dataInicio, dataFim, estabelecimentoAtivoId]);

  useEffect(() => { fetchData(); }, [fetchData]);

  // ProtectedRoute handles auth loading
  if (!usuario) return <Navigate to="/login" replace />;

  const periodoLabel = dataInicio === dataFim
    ? format(new Date(dataInicio + "T12:00:00"), "dd/MM/yyyy", { locale: ptBR })
    : `${format(new Date(dataInicio + "T12:00:00"), "dd/MM/yyyy", { locale: ptBR })} – ${format(new Date(dataFim + "T12:00:00"), "dd/MM/yyyy", { locale: ptBR })}`;

  const faturamento = resumo?.total_vendido ?? 0;
  const impostoEstimado = configImposto?.tipo_imposto === "percentual"
    ? faturamento * (configImposto.percentual_imposto / 100)
    : configImposto?.tipo_imposto === "fixo" ? configImposto.valor_das : 0;
  const lucroBruto = faturamento - gastosTotal;
  const lucroLiquido = lucroBruto - impostoEstimado;

  return (
    <div className="min-h-full bg-[#0a0a0a] text-zinc-200 font-sans selection:bg-[#a3e635]/30 selection:text-[#a3e635] pb-20">

      {/* Header */}
      <header className="border-b border-white/5 bg-[#0a0a0a]/80 backdrop-blur-md sticky top-0 z-10 px-6 py-4 flex items-center gap-4">
        <Link to="/">
          <ButtonOS variant="outline" size="icon" className="h-10 w-10 shrink-0 border-white/10 rounded-xl">
            <ArrowLeft className="h-5 w-5" />
          </ButtonOS>
        </Link>
        <div className="flex-1 min-w-0">
          <h1 className="text-xl font-bold text-white tracking-tight flex items-center gap-2">
            Dashboard Gerencial
            {isLoading && <RefreshCw className="h-4 w-4 animate-spin text-[#a3e635]" />}
          </h1>
          <p className="text-xs font-medium text-zinc-500 uppercase tracking-widest mt-0.5">{periodoLabel}</p>
        </div>
        <div className="hidden sm:flex items-center space-x-2 bg-white/5 border border-white/10 px-4 py-2 rounded-full mr-2">
          <div className="w-2 h-2 rounded-full bg-[#a3e635] animate-pulse" />
          <span className="text-[10px] text-[#a3e635] font-bold uppercase tracking-widest">
            {lastUpdated ? `Atualizado ${format(lastUpdated, "HH:mm")}` : "Conectado"}
          </span>
        </div>
        <ButtonOS variant="ghost" size="icon" onClick={fetchData} disabled={isLoading} className="rounded-xl bg-white/5">
          <RefreshCw className="h-5 w-5" />
        </ButtonOS>
      </header>

      <main className="max-w-6xl mx-auto p-6 space-y-6">

        {/* Filtros */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex gap-2 overflow-x-auto pb-6 scrollbar-none">
            {PERIODO_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                onClick={() => setPeriodo(opt.value)}
                className={`px-5 py-2.5 rounded-full text-xs font-bold transition-all whitespace-nowrap uppercase tracking-widest ${
                  periodo === opt.value
                    ? "bg-[#a3e635] text-zinc-950"
                    : "bg-[#141414] text-zinc-400 hover:text-white hover:bg-white/5 border border-white/5"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
          {periodo === "custom" && (
            <div className="flex items-center gap-2 bg-[#141414] border border-white/10 rounded-full px-4 py-1.5">
              <CalendarDays className="h-4 w-4 text-zinc-500" />
              <input type="date" value={dataInicio} onChange={(e) => setDataInicio(e.target.value)} className="bg-transparent text-sm text-white focus:outline-none font-medium" style={{ colorScheme: "dark" }} />
              <span className="text-zinc-600 font-bold">-</span>
              <input type="date" value={dataFim} onChange={(e) => setDataFim(e.target.value)} className="bg-transparent text-sm text-white focus:outline-none font-medium" style={{ colorScheme: "dark" }} />
            </div>
          )}
        </div>

        {/* Bento Grid 1: 2x2 no desktop */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Row 1 Left: Total Vendido */}
          <CardOS variant="green" className="justify-between min-h-[220px]">
            <div className="flex justify-between items-start mb-6">
              <div className="w-12 h-12 rounded-full border border-black/10 flex items-center justify-center bg-black/5">
                <TrendingUp className="h-6 w-6 opacity-80" />
              </div>
              <div className="bg-[#92cf2f] px-3 py-1 rounded-full text-[10px] font-bold tracking-widest opacity-90 uppercase">Faturamento Bruto</div>
            </div>
            <div>
              <p className="text-sm font-bold opacity-70 mb-1 tracking-wide uppercase">Total Vendido</p>
              <h2 className="font-extrabold tracking-tighter leading-none mb-6 whitespace-nowrap" style={{ fontSize: "clamp(1.75rem, 6vw, 3.75rem)" }}>
                {resumo ? fmt(resumo.total_vendido) : "—"}
              </h2>
              <div className="grid grid-cols-2 gap-4 pt-4 border-t border-black/10">
                <div>
                  <p className="text-[10px] font-bold opacity-70 uppercase tracking-widest mb-0.5 flex items-center gap-1"><Wallet className="h-3 w-3" /> Recebido</p>
                  <p className="text-lg font-extrabold whitespace-nowrap">{resumo ? fmt(resumo.total_recebido) : "—"}</p>
                </div>
                <div>
                  <p className="text-[10px] font-bold opacity-70 uppercase tracking-widest mb-0.5 flex items-center gap-1"><TrendingDown className="h-3 w-3" /> Em Aberto</p>
                  <p className="text-lg font-bold opacity-90 whitespace-nowrap">{resumo ? fmt(resumo.total_aberto) : "—"}</p>
                </div>
              </div>
            </div>
          </CardOS>

          {/* Row 1 Right: Informações Extras (desktop) / hidden mobile */}
          <div className="hidden lg:flex flex-col items-center justify-center rounded-[2rem] border border-dashed border-white/10 p-8 text-center">
            <p className="text-sm font-bold text-zinc-500 uppercase tracking-widest mb-2">Informações extras</p>
            <ArrowDown className="h-5 w-5 text-zinc-600" />
          </div>

          {/* Row 2 Left: Lucro Líquido */}
          <CardOS className="flex flex-col justify-between">
            <div className="flex justify-between items-start mb-4">
              <div className="w-10 h-10 bg-[#a3e635]/10 rounded-full flex items-center justify-center border border-[#a3e635]/20">
                <Minus className="h-5 w-5 text-[#a3e635]" />
              </div>
              <BadgeOS variant={lucroLiquido >= 0 ? "success" : "danger"}>Resultado Final</BadgeOS>
            </div>
            <div>
              <p className="text-xs font-bold text-zinc-500 uppercase tracking-widest mb-1">Lucro Líquido</p>
              <h2 className={`font-extrabold tracking-tight mb-6 whitespace-nowrap ${lucroLiquido >= 0 ? "text-white" : "text-red-400"}`} style={{ fontSize: "clamp(1.5rem, 5vw, 3rem)" }}>
                {resumo ? fmt(lucroLiquido) : "—"}
              </h2>
              <div className="grid grid-cols-3 gap-2 pt-4 border-t border-white/5">
                <div>
                  <p className="text-[10px] font-bold text-zinc-600 uppercase tracking-widest mb-0.5">Lucro Bruto</p>
                  <p className="text-sm font-bold text-zinc-300 whitespace-nowrap">{fmt(lucroBruto)}</p>
                </div>
                <div>
                  <p className="text-[10px] font-bold text-zinc-600 uppercase tracking-widest mb-0.5">Imposto</p>
                  <p className="text-sm font-bold text-red-400/80 whitespace-nowrap">{fmt(impostoEstimado)}</p>
                </div>
                <div>
                  <p className="text-[10px] font-bold text-zinc-600 uppercase tracking-widest mb-0.5">Perdas</p>
                  <p className="text-sm font-bold text-red-400/80 whitespace-nowrap">{fmt(totalPerdasPeriodo)}</p>
                </div>
              </div>
            </div>
          </CardOS>

          {/* Row 2 Right: Ticket Médio + Comandas lado a lado */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <CardOS className="justify-center items-center text-center">
              <div className="w-10 h-10 bg-white/5 rounded-full flex items-center justify-center mb-4 mx-auto">
                <CreditCard className="h-5 w-5 text-zinc-400" />
              </div>
              <h2 className="font-extrabold text-white tracking-tight mb-2 whitespace-nowrap" style={{ fontSize: "clamp(1.5rem, 5vw, 2.25rem)" }}>{resumo ? fmt(resumo.ticket_medio) : "—"}</h2>
              <p className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest">Ticket Médio</p>
            </CardOS>

            <CardOS className="justify-center items-center text-center">
              <div className="w-10 h-10 bg-white/5 rounded-full flex items-center justify-center mb-4 mx-auto">
                <ShoppingBag className="h-5 w-5 text-zinc-400" />
              </div>
              <h2 className="font-extrabold text-white tracking-tight mb-2 whitespace-nowrap" style={{ fontSize: "clamp(1.5rem, 5vw, 2.25rem)" }}>{resumo ? String(resumo.qtd_comandas) : "—"}</h2>
              <p className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest">Comandas Fechadas</p>
            </CardOS>
          </div>
        </div>

        {/* Cancelamentos section removed — now inside the 2x2 grid below */}

        {/* Bento Grid 2: Gráficos — 2x2 */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <CardOS className="flex flex-col min-h-[300px]">
            <div className="mb-6 flex justify-between items-end">
              <div>
                <h3 className="text-white font-extrabold text-xl tracking-tight">Horário de Pico</h3>
                <p className="text-zinc-500 text-sm font-medium mt-1">Comandas fechadas por hora</p>
              </div>
              <Clock className="h-6 w-6 text-zinc-700" />
            </div>
            <div className="flex-1 w-full -ml-4">
              {horasPico.length === 0 ? (
                <div className="h-full flex items-center justify-center text-zinc-600 font-medium">Sem dados no período</div>
              ) : (
                <ResponsiveContainer width="100%" height={220}>
                  <BarChart data={horasPico} margin={{ top: 0, right: 0, left: -10, bottom: 0 }}>
                    <XAxis dataKey="hora" tick={{ fontSize: 10, fill: "#71717a", fontWeight: "bold" }} axisLine={false} tickLine={false} dy={10} />
                    <YAxis tick={{ fontSize: 10, fill: "#71717a", fontWeight: "bold" }} axisLine={false} tickLine={false} tickFormatter={(v) => `R$${(v / 1000).toFixed(0)}k`} width={50} />
                    <Tooltip formatter={(v: number) => [fmt(v), "Total"]} contentStyle={{ background: "#141414", border: "1px solid rgba(255,255,255,0.1)", borderRadius: 16, fontSize: 12, color: "#fff", fontWeight: "bold" }} itemStyle={{ color: "#a3e635", fontWeight: "900" }} cursor={{ fill: "rgba(255,255,255,0.02)" }} />
                    <Bar dataKey="total" radius={[6, 6, 0, 0]}>
                      {horasPico.map((entry, idx) => {
                        const maxVal = Math.max(...horasPico.map((h) => h.total));
                        return <Cell key={idx} fill={entry.total === maxVal ? "#a3e635" : "#27272a"} />;
                      })}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              )}
            </div>
          </CardOS>

          <CardOS>
            <div className="mb-6 flex justify-between items-end">
              <div>
                <h3 className="text-white font-extrabold text-xl tracking-tight">Pagamentos</h3>
                <p className="text-zinc-500 text-sm font-medium mt-1">Distribuição por método</p>
              </div>
              <CreditCard className="h-6 w-6 text-zinc-700" />
            </div>
            <div className="space-y-5">
              {pagamentos.length === 0
                ? <div className="py-10 text-center text-zinc-600 font-medium">Sem pagamentos no período</div>
                : pagamentos.map((p) => <PaymentBar key={p.forma_pagamento} {...p} />)
              }
            </div>
          </CardOS>

          <CardOS className="p-0 overflow-hidden flex flex-col">
            <div className="p-6 border-b border-white/5 flex justify-between items-center bg-[#141414] z-10">
              <h3 className="text-white font-extrabold text-lg tracking-tight flex items-center gap-2">
                <BarChart2 className="h-5 w-5 text-[#a3e635]" /> Produtos Mais Vendidos
              </h3>
              <BadgeOS>Top 10</BadgeOS>
            </div>
            {produtos.length === 0
              ? <div className="p-10 text-center text-zinc-600 font-medium">Sem vendas no período</div>
              : (
                <table className="w-full text-sm text-left">
                  <thead className="text-[10px] text-zinc-500 uppercase tracking-widest bg-white/5">
                    <tr>
                      <th className="py-3 px-6 font-bold">Produto</th>
                      <th className="py-3 px-4 font-bold text-right">Qtd</th>
                      <th className="py-3 px-4 font-bold text-right">Faturamento</th>
                      <th className="py-3 px-6 font-bold text-right">%</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5">
                    {produtos.slice(0, 10).map((p, i) => (
                      <tr key={i} className="hover:bg-white/[0.02] transition-colors">
                        <td className="py-3 px-6 font-bold text-zinc-200 truncate max-w-[160px]">{p.nome_produto}</td>
                        <td className="py-3 px-4 text-right tabular-nums text-zinc-400 font-medium">{p.quantidade_total}</td>
                        <td className="py-3 px-4 text-right tabular-nums text-white font-extrabold">{fmt(p.total_faturado)}</td>
                        <td className="py-3 px-6 text-right">
                          <span className="bg-[#a3e635]/10 text-[#a3e635] px-2 py-1 rounded text-[10px] font-bold">{fmtPct(p.percentual)}</span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )
            }
          </CardOS>

          {/* 4th Card: Taxa de Cancelamento */}
          <CardOS className="flex flex-col justify-between">
            <div className="mb-6 flex justify-between items-end">
              <div>
                <h3 className="text-white font-extrabold text-xl tracking-tight">Cancelamentos</h3>
                <p className="text-zinc-500 text-sm font-medium mt-1">Itens cancelados no período</p>
              </div>
              <XCircle className="h-6 w-6 text-zinc-700" />
            </div>
            {cancelamentos && cancelamentos.total_itens > 0 ? (
              <div className="space-y-5 flex-1 flex flex-col justify-center">
                <div className="flex items-end gap-3">
                  <h2 className="text-5xl font-extrabold text-white tracking-tight">{cancelamentos.total_itens}</h2>
                  <span className="text-sm font-bold text-zinc-500 mb-1">itens</span>
                </div>
                <div className="space-y-3">
                  <div className="flex items-center justify-between text-sm">
                    <span className="font-bold text-zinc-400">Valor perdido</span>
                    <span className="font-extrabold text-red-400">{fmt(cancelamentos.valor_total)}</span>
                  </div>
                  <div className="flex items-center justify-between text-sm">
                    <span className="font-bold text-zinc-400">Taxa de cancelamento</span>
                    <span className="font-extrabold text-white">{fmtPct(cancelamentos.percentual)}</span>
                  </div>
                  <div className="flex items-center justify-between text-sm">
                    <span className="font-bold text-zinc-400">Mais cancelado</span>
                    <span className="font-bold text-zinc-200 truncate max-w-[140px]">{cancelamentos.produto_mais_cancelado}</span>
                  </div>
                </div>
              </div>
            ) : (
              <div className="flex-1 flex flex-col items-center justify-center text-center py-6">
                <div className="w-12 h-12 rounded-full bg-[#a3e635]/10 flex items-center justify-center mb-3">
                  <AlertTriangle className="h-5 w-5 text-[#a3e635]" />
                </div>
                <p className="text-sm font-bold text-zinc-400">Nenhum cancelamento</p>
                <p className="text-xs text-zinc-600 mt-1">Excelente! Sem itens cancelados no período.</p>
              </div>
            )}
          </CardOS>
        </div>

        {/* Bento Grid 3: Caixas e Alertas */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {caixas.length > 0 && (
            <CardOS className="flex-1">
              <div className="mb-6 flex justify-between items-center">
                <h3 className="text-white font-extrabold text-lg tracking-tight flex items-center gap-2">
                  <Wallet className="h-5 w-5 text-[#a3e635]" /> Performance de Caixas
                </h3>
              </div>
              <div className="space-y-4">
                {caixas.map((cx) => (
                  <div key={cx.id} className="rounded-2xl border border-white/5 bg-black/20 p-4 space-y-4 hover:border-white/10 transition-colors">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm font-bold text-white">{cx.nome_aberto_por ? `Operador: ${cx.nome_aberto_por}` : "Caixa Padrão"}</p>
                        <p className="text-[10px] text-zinc-500 uppercase tracking-widest font-bold mt-0.5">
                          {format(new Date(cx.aberto_em), "dd/MM HH:mm")}
                          {cx.fechado_em && ` → ${format(new Date(cx.fechado_em), "HH:mm")}`}
                        </p>
                      </div>
                      <BadgeOS variant={cx.status === "aberto" ? "success" : "default"}>
                        {cx.status === "aberto" ? "Em aberto" : "Fechado"}
                      </BadgeOS>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs bg-white/5 p-3 rounded-xl">
                      <div>
                        <p className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest mb-0.5">Abertura</p>
                        <p className="font-extrabold text-white">{fmt(cx.valor_inicial)}</p>
                      </div>
                      <div>
                        <p className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest mb-0.5">Esperado</p>
                        <p className="font-extrabold text-[#a3e635]">{fmt(cx.total_geral)}</p>
                      </div>
                      {cx.valor_contado_dinheiro != null && (
                        <div>
                          <p className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest mb-0.5">Contado</p>
                          <p className="font-extrabold text-white">{fmt(cx.valor_contado_dinheiro)}</p>
                        </div>
                      )}
                      {cx.diferenca_dinheiro != null && (
                        <div>
                          <p className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest mb-0.5">Diferença</p>
                          <p className={`font-extrabold ${cx.diferenca_dinheiro < 0 ? "text-red-400" : cx.diferenca_dinheiro > 0 ? "text-[#a3e635]" : "text-white"}`}>
                            {cx.diferenca_dinheiro > 0 ? "+" : ""}{fmt(cx.diferenca_dinheiro)}
                          </p>
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </CardOS>
          )}
          <div className="w-full">
            <AlertasValidade />
          </div>
        </div>

      </main>
    </div>
  );
}
