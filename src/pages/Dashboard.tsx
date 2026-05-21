// Dashboard - Financial Overview
import React, { useState, useEffect, useCallback, useRef } from "react";
import { useQuery, useQueryClient, keepPreviousData } from "@tanstack/react-query";
import { Navigate, useNavigate } from "react-router-dom";
import {
  MoreHorizontal, CheckCircle2, Flame, TrendingDown, Zap,
  LayoutGrid, ChevronDown, CreditCard, UtensilsCrossed, Users,
  PieChart, ChefHat, AlertTriangle, Loader2, Sparkles, Lock,
} from "lucide-react";
import {
  format, differenceInDays,
  eachDayOfInterval,
} from "date-fns";
import { getDataBrasilia } from "@/utils/dataBrasilia";
import { ptBR } from "date-fns/locale";
import {
  ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip, CartesianGrid,
} from "recharts";
import { useAuth } from "@/hooks/useAuth";
import { useUnidades } from "@/hooks/useUnidades";
import { supabase } from "@/integrations/supabase/client";
import { formatBRL, formatBRLShort } from "@/utils/format";
import { getCicloAtual, getCicloAnterior } from "@/utils/cicloFinanceiro";
import { startOfMonth } from "date-fns";
import { toast } from "sonner";
import { usePlano } from "@/hooks/usePlano";
import { NumberSkeleton, RefreshingIndicator } from "@/components/DataSkeleton";

// ── Helpers ────────────────────────────────────────────────────────────────
const fmt = formatBRL;
const fmtShort = formatBRLShort;

// ── HeroCard ──────────────────────────────────────────────────────────────
function HeroCard({ faturamento, lucro, gastosTotais, variacaoMensal, isLoading }: { faturamento: number; lucro: number; gastosTotais: number; variacaoMensal?: number; isLoading?: boolean }) {
  const up = variacaoMensal != null && variacaoMensal >= 0;
  const cardStyle = { padding: "1.25rem 1.5rem" };
  const numStyle: React.CSSProperties = { fontSize: "clamp(1.75rem, 3.5vw, 3.5rem)", marginTop: "0.25rem", lineHeight: 1 };
  const numStyleSm: React.CSSProperties = { fontSize: "clamp(1.25rem, 2.5vw, 2rem)", marginTop: "0.25rem", lineHeight: 1 };
  return (
    <div className="flex flex-col gap-4 h-full">
      <div className="flex flex-col flex-1 justify-center rounded-[2.5rem] bg-gradient-to-r from-orange-500 to-amber-500 text-white" style={cardStyle}>
        <div className="flex items-center gap-2">
          <p className="text-xs font-black uppercase tracking-widest opacity-60">Você vendeu</p>
          {variacaoMensal != null && (
            <span className={`shrink-0 rounded-full px-3 py-1 text-xs font-bold ${up ? "bg-black/10" : "bg-black/20"}`}>
              {up ? "+" : ""}{variacaoMensal.toFixed(1)}%
            </span>
          )}
        </div>
        {isLoading ? (
          <NumberSkeleton size="xl" className="mt-1 bg-white/20" />
        ) : (
          <h2 className="font-black tracking-tight whitespace-nowrap" style={numStyle}>
            {fmt(faturamento)}
          </h2>
        )}
      </div>

      <div className="flex flex-col flex-1 justify-center rounded-[2.5rem] border border-border bg-card" style={cardStyle}>
        <p className="text-xs font-black uppercase tracking-widest text-red-400">Descontando seus gastos</p>
        {isLoading ? <NumberSkeleton size="lg" className="mt-1" /> : (
          <p className="font-black text-foreground whitespace-nowrap" style={numStyleSm}>{fmt(gastosTotais)}</p>
        )}
      </div>

      <div className="flex flex-col flex-1 justify-center rounded-[2.5rem] border border-border bg-card" style={cardStyle}>
        <p className="text-xs font-black uppercase tracking-widest text-orange-400">Sobra pra você</p>
        {isLoading ? <NumberSkeleton size="lg" className="mt-1" /> : (
          <p className="font-black text-foreground whitespace-nowrap" style={numStyleSm}>{fmt(lucro)}</p>
        )}
      </div>
    </div>
  );
}

// ── ChartCard ─────────────────────────────────────────────────────────────

function ChartTooltip({ active, payload, label }: any) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-xl border border-border bg-card px-3 py-2 shadow-lg">
      <p className="text-xs font-bold text-foreground mb-1">Dia {parseInt(label, 10)}</p>
      {payload.map((p: any) => (
        <p key={p.dataKey} className="text-xs" style={{ color: p.color }}>
          {p.dataKey === "atual" ? "Atual" : "Anterior"}: {fmt(p.value)}
        </p>
      ))}
    </div>
  );
}

function ChartCard({ data }: { data: { data: string; atual: number; anterior: number }[] }) {
  const maxVal = Math.max(...data.map(d => Math.max(d.atual, d.anterior)), 1);
  const yDomain: [number, number] = [0, Math.ceil(maxVal * 1.1)];

  return (
    <div className="flex h-full flex-col rounded-[2.5rem] border border-border bg-card/30 p-6 backdrop-blur-md">
      <div className="mb-4 flex items-center justify-between">
        <h3 className="text-lg font-bold text-foreground">Suas vendas nesse mês</h3>
        <div className="flex items-center gap-3 text-xs text-muted-foreground">
          <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-orange-500 inline-block" /> Atual</span>
          <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-muted-foreground inline-block" /> Anterior</span>
        </div>
      </div>
      <div className="relative flex-1">
        <span className="absolute -top-1 left-0 text-[10px] font-bold text-muted-foreground tracking-wider">R$</span>
        <ResponsiveContainer width="100%" height={220}>
          <AreaChart data={data} margin={{ top: 14, right: 8, left: -20, bottom: 4 }}>
            <defs>
              <linearGradient id="gradAtual" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#f97316" stopOpacity={0.3} />
                <stop offset="95%" stopColor="#f97316" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
            <XAxis
              dataKey="data"
              tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 10 }}
              axisLine={false}
              tickLine={false}
              tickFormatter={(v: string) => String(parseInt(v, 10))}
              interval="preserveStartEnd"
            />
            <YAxis
              domain={yDomain}
              tick={false}
              axisLine={false}
              tickLine={false}
              width={4}
            />
            <Tooltip content={<ChartTooltip />} />
            <Area type="monotone" dataKey="anterior" stroke="hsl(var(--muted-foreground))" strokeWidth={1.5} fill="none" dot={false} />
            <Area type="monotone" dataKey="atual" stroke="#f97316" strokeWidth={2.5} fill="url(#gradAtual)" dot={false} activeDot={{ r: 4, fill: "#f97316", stroke: "hsl(var(--background))", strokeWidth: 2 }} />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

// ── Stat Block ─────────────────────────────────────────────────────────────

function StatBlock({ icon: Icon, label, value, sub, color = "zinc" }: {
  icon: React.ElementType; label: string; value: string | number; sub?: string; color?: "zinc" | "white" | "dark";
}) {
  const colors = {
    zinc:  "bg-card/50 border-border text-foreground",
    white: "bg-muted border-border text-foreground",
    dark:  "bg-background border-border text-foreground",
  }[color];
  return (
    <div className={`flex flex-col justify-between rounded-[2rem] border p-5 backdrop-blur-sm transition-all hover:-translate-y-1 ${colors}`}>
      <div className="flex items-start justify-between">
        <div>
          <Icon className="h-5 w-5 opacity-70" />
        </div>
        <button className="text-current opacity-40 hover:opacity-100"><MoreHorizontal className="h-5 w-5" /></button>
      </div>
      <div className="mt-4">
        <h3 className="text-2xl font-bold tracking-tight">{value}</h3>
        <p className="text-xs font-medium opacity-60 uppercase tracking-wide mt-1">{label}</p>
        {sub && <p className="mt-2 text-xs font-bold opacity-80">{sub}</p>}
      </div>
    </div>
  );
}

// ── Meta Card ─────────────────────────────────────────────────────────────
function MetaCard({ meta, atual, navigate }: { meta: number; atual: number; navigate: (p: string) => void }) {
  const percent = meta > 0 ? Math.min((atual / meta) * 100, 100) : 0;
  return (
    <div className="flex flex-col rounded-[2.5rem] border border-border bg-card/30 p-6 backdrop-blur-md h-full">
      <div className="mb-6 flex items-center justify-between">
        <h3 className="text-lg font-bold text-foreground">Meta Mensal</h3>
        <div className="flex items-center gap-2">
          <div className="rounded-full bg-muted px-3 py-1 text-xs text-muted-foreground">{percent.toFixed(0)}%</div>
          <button className="text-xs text-orange-400 hover:underline font-medium" onClick={() => navigate("/metas")}>Ver →</button>
        </div>
      </div>

      <div className="relative mb-6 h-4 rounded-full bg-muted">
        <div
          className="h-full rounded-full bg-gradient-to-r from-orange-500 to-amber-500 transition-all duration-1000"
          style={{ width: `${percent}%` }}
        />
      </div>

      <div className="flex justify-between border-t border-border pt-4">
        <div>
          <p className="text-xs text-muted-foreground uppercase">Realizado</p>
          <p className="text-lg font-bold text-foreground">{fmt(atual)}</p>
        </div>
        <div className="text-right">
          <p className="text-xs text-muted-foreground uppercase">Meta</p>
          <p className="text-lg font-bold text-muted-foreground">{fmt(meta)}</p>
        </div>
      </div>
    </div>
  );
}

// ── Alert Banner ──────────────────────────────────────────────────────────
function AlertBanner({ type, msg }: { type: "success" | "warning" | "danger" | "info"; msg: string }) {
  const config = {
    success: { icon: CheckCircle2, color: "text-orange-400",     bg: "bg-orange-500/10 border-orange-500/20" },
    warning: { icon: Flame,        color: "text-yellow-400",   bg: "bg-yellow-400/10 border-yellow-400/20" },
    danger:  { icon: TrendingDown, color: "text-red-400",      bg: "bg-red-400/10 border-red-400/20" },
    info:    { icon: Zap,          color: "text-indigo-400",   bg: "bg-indigo-400/10 border-indigo-400/20" },
  }[type];
  const Icon = config.icon;
  return (
    <div className={`flex items-start gap-3 p-4 rounded-2xl border ${config.bg}`}>
      <Icon className={`h-4 w-4 shrink-0 mt-0.5 ${config.color}`} />
      <p className="text-xs text-foreground/80 leading-relaxed">{msg}</p>
    </div>
  );
}

// ── Main ──────────────────────────────────────────────────────────────────
export default function Dashboard() {
  const { usuario, loading } = useAuth();
  const { isGrupo, estabelecimentoAtivoId, unidadeAtiva } = useUnidades();
  const navigate = useNavigate();
  const { temAcesso } = usePlano();
  const queryClient = useQueryClient();

  const estabFilter = estabelecimentoAtivoId ?? usuario?.estabelecimento_id;

  // ── Main financial data via useQuery (cached, stale-while-revalidate) ──
  const { data: finData, isLoading: loadingFin, isRefetching, isError: fetchError } = useQuery({
    queryKey: ["dashboard-financeiro", estabFilter],
    enabled: !!usuario && !!estabFilter,
    placeholderData: keepPreviousData,
    queryFn: async () => {
      const hoje = getDataBrasilia();

      const configRes = await supabase.from("configuracoes_financeiras")
        .select("tipo_imposto, percentual_imposto, valor_das, dia_fechamento, taxa_credito_percentual, taxa_debito_percentual")
        .eq("estabelecimento_id", estabFilter!)
        .limit(1).maybeSingle();
      const cfg = configRes.data as any;
      const dia = cfg?.dia_fechamento ?? 1;
      const taxaCredito = Number(cfg?.taxa_credito_percentual ?? 0);
      const taxaDebito = Number(cfg?.taxa_debito_percentual ?? 0);

      const ciclo = getCicloAtual(dia);
      const inicioCiclo = ciclo.inicio;
      const fimCiclo = ciclo.fim;
      const cicloAnt = getCicloAnterior(dia);
      const inicioCicloAnt = cicloAnt.inicio;
      const fimCicloAnt = cicloAnt.fim;
      const inicioMesCalendario = startOfMonth(hoje);
      const fimMesCalendario = hoje;
      const inicioMesAnterior = new Date(hoje.getFullYear(), hoje.getMonth() - 1, 1);
      const fimMesAnterior = new Date(hoje.getFullYear(), hoje.getMonth(), 0, 23, 59, 59, 999);

      const [pagRes, pagAntRes, metaRes, fixosRes, variaveisRes, comandasRes, abertas, vrRes, vrAntRes, pagMesRes, vrMesRes, pagChartAtualRes, vrChartAtualRes, pagChartAntRes, vrChartAntRes] = await Promise.all([
        supabase.from("pagamentos").select("valor, criado_em, metodo").eq("estabelecimento_id", estabFilter!).gte("criado_em", inicioCiclo.toISOString()).lte("criado_em", fimCiclo.toISOString()),
        supabase.from("pagamentos").select("valor, criado_em").eq("estabelecimento_id", estabFilter!).gte("criado_em", inicioCicloAnt.toISOString()).lte("criado_em", fimCicloAnt.toISOString()),
        supabase.from("metas_financeiras" as any).select("valor_meta").eq("estabelecimento_id", estabFilter!).eq("tipo", "faturamento_bruto").eq("periodo", "mensal").eq("ativo", true).limit(1).maybeSingle(),
        supabase.from("gastos_fixos").select("valor, descricao").eq("estabelecimento_id", estabFilter!).eq("ativo", true),
        supabase.from("gastos_variaveis").select("valor, descricao, data_referencia").eq("estabelecimento_id", estabFilter!).gte("data_referencia", format(inicioCiclo, "yyyy-MM-dd")).lte("data_referencia", format(fimCiclo, "yyyy-MM-dd")),
        supabase.from("comandas").select("valor_total, created_at, desconto_manual").eq("estabelecimento_id", estabFilter!).gte("created_at", inicioCiclo.toISOString()).lte("created_at", fimCiclo.toISOString()).eq("status", "fechada"),
        supabase.from("comandas").select("id", { count: "exact", head: true }).eq("estabelecimento_id", estabFilter!).eq("status", "aberta"),
        supabase.from("vendas_rapidas" as any).select("valor_total, created_at").eq("estabelecimento_id", estabFilter!).gte("created_at", inicioCiclo.toISOString()).lte("created_at", fimCiclo.toISOString()),
        supabase.from("vendas_rapidas" as any).select("valor_total, created_at").eq("estabelecimento_id", estabFilter!).gte("created_at", inicioCicloAnt.toISOString()).lte("created_at", fimCicloAnt.toISOString()),
        supabase.from("pagamentos").select("valor").eq("estabelecimento_id", estabFilter!).gte("criado_em", inicioMesCalendario.toISOString()).lte("criado_em", fimMesCalendario.toISOString()),
        supabase.from("vendas_rapidas" as any).select("valor_total").eq("estabelecimento_id", estabFilter!).gte("created_at", inicioMesCalendario.toISOString()).lte("created_at", fimMesCalendario.toISOString()),
        supabase.from("pagamentos").select("valor, criado_em").eq("estabelecimento_id", estabFilter!).gte("criado_em", inicioMesCalendario.toISOString()).lte("criado_em", fimMesCalendario.toISOString()),
        supabase.from("vendas_rapidas" as any).select("valor_total, created_at").eq("estabelecimento_id", estabFilter!).gte("created_at", inicioMesCalendario.toISOString()).lte("created_at", fimMesCalendario.toISOString()),
        supabase.from("pagamentos").select("valor, criado_em").eq("estabelecimento_id", estabFilter!).gte("criado_em", inicioMesAnterior.toISOString()).lte("criado_em", fimMesAnterior.toISOString()),
        supabase.from("vendas_rapidas" as any).select("valor_total, created_at").eq("estabelecimento_id", estabFilter!).gte("created_at", inicioMesAnterior.toISOString()).lte("created_at", fimMesAnterior.toISOString()),
      ]);

      const pags = pagRes.data ?? [];
      const pagsAnt = pagAntRes.data ?? [];
      const vendasRapidas = (vrRes.data ?? []) as any[];
      const vendasRapidasAnt = (vrAntRes.data ?? []) as any[];

      const fatPagamentos = pags.reduce((s: number, p: any) => s + Number(p.valor), 0);
      const fatVR = vendasRapidas.reduce((s: number, v: any) => s + Number(v.valor_total), 0);
      const faturamento = fatPagamentos + fatVR;

      const fatAntPag = pagsAnt.reduce((s: number, p: any) => s + Number(p.valor), 0);
      const fatAntVR = vendasRapidasAnt.reduce((s: number, v: any) => s + Number(v.valor_total), 0);
      const fatAnterior = fatAntPag + fatAntVR;

      const totalFixos = (fixosRes.data ?? []).reduce((s: number, g: any) => s + Number(g.valor), 0);
      const totalVar = (variaveisRes.data ?? []).reduce((s: number, g: any) => s + Number(g.valor), 0);

      let totalTaxasCartao = 0;
      pags.forEach((p: any) => {
        const val = Number(p.valor);
        if (p.metodo === "credito") totalTaxasCartao += val * (taxaCredito / 100);
        else if (p.metodo === "debito") totalTaxasCartao += val * (taxaDebito / 100);
      });

      const totalDescontos = (comandasRes.data ?? []).reduce((s: number, c: any) => s + Number(c.desconto_manual ?? 0), 0);
      const fatMesPag = (pagMesRes.data ?? []).reduce((s: number, p: any) => s + Number(p.valor), 0);
      const fatMesVR = (vrMesRes.data ?? []).reduce((s: number, v: any) => s + Number(v.valor_total), 0);
      const faturamentoMensal = fatMesPag + fatMesVR;

      let imposto = 0;
      if (cfg?.tipo_imposto === "percentual") imposto = (faturamentoMensal * Number(cfg.percentual_imposto ?? 0)) / 100;
      else if (cfg?.tipo_imposto === "fixo") imposto = Number(cfg.valor_das ?? 0);
      const lucro = faturamento - totalTaxasCartao - totalDescontos - imposto - totalFixos - totalVar;
      const qtdVendas = (comandasRes.data ?? []).length + vendasRapidas.length;
      const ticketMedio = qtdVendas > 0 ? faturamento / qtdVendas : 0;
      const variacaoMensal = fatAnterior > 0 ? ((faturamento - fatAnterior) / fatAnterior) * 100 : undefined;

      const fixosList = (fixosRes.data ?? []).map((g: any) => ({ descricao: g.descricao, valor: Number(g.valor) })).sort((a: any, b: any) => b.valor - a.valor);
      const variaveisList = (variaveisRes.data ?? []).map((g: any) => ({ descricao: g.descricao, valor: Number(g.valor) })).sort((a: any, b: any) => b.valor - a.valor);

      // Chart
      const chartPagsAtual = (pagChartAtualRes.data ?? []) as any[];
      const chartVrAtual = (vrChartAtualRes.data ?? []) as any[];
      const chartPagsAnt = (pagChartAntRes.data ?? []) as any[];
      const chartVrAnt = (vrChartAntRes.data ?? []) as any[];
      const ultimoDiaMes = new Date(hoje.getFullYear(), hoje.getMonth() + 1, 0);
      const diasMes = eachDayOfInterval({ start: inicioMesCalendario, end: ultimoDiaMes });
      const porDia: Record<string, number> = {};
      const porDiaAnt: Record<string, number> = {};
      chartPagsAtual.forEach((p: any) => { const d = format(new Date(p.criado_em), "dd"); porDia[d] = (porDia[d] ?? 0) + Number(p.valor); });
      chartVrAtual.forEach((v: any) => { const d = format(new Date(v.created_at), "dd"); porDia[d] = (porDia[d] ?? 0) + Number(v.valor_total); });
      chartPagsAnt.forEach((p: any) => { const d = format(new Date(p.criado_em), "dd"); porDiaAnt[d] = (porDiaAnt[d] ?? 0) + Number(p.valor); });
      chartVrAnt.forEach((v: any) => { const d = format(new Date(v.created_at), "dd"); porDiaAnt[d] = (porDiaAnt[d] ?? 0) + Number(v.valor_total); });
      const chartData = diasMes.map(d => ({ data: format(d, "dd"), atual: porDia[format(d, "dd")] ?? 0, anterior: porDiaAnt[format(d, "dd")] ?? 0 }));

      return {
        realizado: { faturamento, lucro, ticketMedio, qtdVendas },
        gastos: { fixos: totalFixos, variaveis: totalVar, fixosList, variaveisList },
        chartData,
        metaMensal: metaRes.data ? { valor_meta: Number((metaRes.data as any).valor_meta) } : null,
        comandasAbertas: abertas.count ?? 0,
        diaFechamento: cfg?.dia_fechamento ?? null,
        variacaoMensal,
        impostoConfig: cfg?.tipo_imposto === "percentual"
          ? { tipo: "percentual", percentual: Number(cfg.percentual_imposto ?? 0), valor: imposto, faturamentoMensal }
          : null,
      };
    },
  });

  // Derived values from query (with safe defaults for loading state)
  const showSkeleton = loadingFin && !finData;
  const realizado = finData?.realizado ?? { faturamento: 0, lucro: 0, ticketMedio: 0, qtdVendas: 0 };
  const gastos = finData?.gastos ?? { fixos: 0, variaveis: 0, fixosList: [] as { descricao: string; valor: number }[], variaveisList: [] as { descricao: string; valor: number }[] };
  const chartData = finData?.chartData ?? [];
  const metaMensal = finData?.metaMensal ?? null;
  const comandasAbertas = finData?.comandasAbertas ?? 0;
  const diaFechamento = finData?.diaFechamento ?? null;
  const variacaoMensal = finData?.variacaoMensal;
  const impostoConfig = finData?.impostoConfig ?? null;

  // ── Realtime: invalidate query cache on changes ──
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const debouncedInvalidate = useCallback(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      queryClient.invalidateQueries({ queryKey: ["dashboard-financeiro", estabFilter] });
    }, 1500);
  }, [estabFilter, queryClient]);

  useEffect(() => {
    if (!usuario) return;
    const channel = supabase
      .channel("dashboard-realtime")
      .on("postgres_changes", { event: "*", schema: "public", table: "pagamentos" }, debouncedInvalidate)
      .on("postgres_changes", { event: "*", schema: "public", table: "comandas" }, debouncedInvalidate)
      .on("postgres_changes", { event: "*", schema: "public", table: "vendas_rapidas" }, debouncedInvalidate)
      .subscribe();
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
      supabase.removeChannel(channel);
    };
  }, [usuario, debouncedInvalidate]);

  // Fetch daily insight (only for plans with IA access)
  const hasIA = temAcesso("consultor_ia");
  const { data: insightDia } = useQuery({
    queryKey: ["dashboard-insight", estabFilter],
    enabled: !!hasIA && !!estabFilter,
    
    queryFn: async () => {
      const { data } = await supabase
        .from("consultor_insights" as any)
        .select("conteudo")
        .eq("estabelecimento_id", estabFilter!)
        .order("data_referencia", { ascending: false })
        .limit(1);
      const latest = (data as any)?.[0];
      return latest?.conteudo ?? null;
    },
  });

  // No blocking spinner — render layout immediately, data fills in background


  if (!usuario) return <Navigate to="/login" replace />;

  const isAdmin = usuario.tipo === "admin";
  const hoje = getDataBrasilia();

  // Calcular datas do ciclo para projeção
  const dia = diaFechamento ?? 1;
  const cicloCalc = getCicloAtual(dia);
  const inicioCicloCalc = cicloCalc.inicio;
  const fimCicloCalc = cicloCalc.fim;

  const diasPassados = differenceInDays(hoje, inicioCicloCalc) + 1;
  const totalDias = differenceInDays(fimCicloCalc, inicioCicloCalc) + 1;
  const projecao = diasPassados > 0 ? (realizado.faturamento / diasPassados) * totalDias : 0;
  const pctMeta = metaMensal ? Math.min((realizado.faturamento / metaMensal.valor_meta) * 100, 100) : null;
  const mesNome = format(hoje, "MMMM", { locale: ptBR });
  const diasRestantes = differenceInDays(fimCicloCalc, hoje);

  const alertMsg = (() => {
    if (!metaMensal) return null;
    if (pctMeta! >= 100) return { type: "success" as const, msg: "Meta atingida! Você superou o objetivo deste mês. Continue assim!" };
    if (projecao >= metaMensal.valor_meta) return { type: "warning" as const, msg: `Ritmo excelente! A projeção de ${fmt(projecao)} indica que você vai superar a meta.` };
    if (pctMeta! >= 70) return { type: "danger" as const, msg: `Projeção atual (${fmt(projecao)}) abaixo da meta. Faltam ${fmt(metaMensal.valor_meta - projecao)}.` };
    return { type: "danger" as const, msg: `Abaixo da meta. Projeção: ${fmt(projecao)} de ${fmt(metaMensal.valor_meta)}.` };
  })();

  return (
    <div className="min-h-full bg-background p-4 font-sans text-foreground sm:p-6 lg:p-8 selection:bg-orange-400 selection:text-black relative">
      {isRefetching && (
        <div className="absolute top-4 right-4 z-10">
          <RefreshingIndicator isRefetching={isRefetching} />
        </div>
      )}
      <div className="mx-auto max-w-[1400px]">

        {/* Header */}
        <header className="mb-8">
          <h1 className="text-3xl md:text-5xl font-light text-foreground">
            Veja seus resultados
          </h1>
          <p className="mt-2 text-muted-foreground capitalize">
            {format(hoje, "MMMM 'de' yyyy", { locale: ptBR })}
            {unidadeAtiva ? ` · ${unidadeAtiva.nome}` : ""}
          </p>
        </header>

        {/* Error banner */}
        {fetchError && (
          <div className="mb-6">
            <AlertBanner type="danger" msg="Não foi possível carregar os dados financeiros. Os valores exibidos podem estar desatualizados." />
          </div>
        )}

        {/* Alert */}
        {isAdmin && alertMsg && (
          <div className="mb-6">
            <AlertBanner type={alertMsg.type} msg={alertMsg.msg} />
          </div>
        )}

        {isAdmin ? (
          <div className="space-y-6">

            {/* ── ROW 1: Hero + Chart ── */}
            <div className="flex flex-col lg:flex-row gap-6">
              {/* Hero Card — proporção dinâmica */}
              <div className="w-full min-w-0 lg:flex-[1.5]" data-tour="hero-card">
                <HeroCard
                  faturamento={realizado.faturamento}
                  lucro={realizado.lucro}
                  gastosTotais={gastos.fixos + gastos.variaveis}
                  variacaoMensal={variacaoMensal}
                  isLoading={showSkeleton}
                />
              </div>

              {/* Chart — encolhe proporcionalmente */}
              <div className="w-full min-w-0 lg:flex-[1] lg:min-w-[280px] min-h-[300px]" data-tour="chart">
                <ChartCard data={chartData} />
              </div>
            </div>

            {/* ── Insight do dia ── */}
            {hasIA && insightDia && (
              <div className="rounded-[2rem] border border-border bg-card/50 p-6 backdrop-blur-sm">
                <div className="flex items-center gap-2 mb-3">
                  <Sparkles className="h-4 w-4 text-orange-400" />
                  <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">Insight do dia</p>
                </div>
                <p className="text-sm text-foreground/80 leading-relaxed">{insightDia}</p>
              </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {/* Card 1 — Gastos Mensais */}
              <div className="rounded-[2rem] border border-border bg-card/50 p-6 flex flex-col justify-between min-h-[200px]">
                <div>
                  <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest mb-1">Gastos Mensais</p>
                  {showSkeleton ? <NumberSkeleton size="lg" className="mt-1" /> : <p className="text-3xl font-black text-foreground mb-4">{fmt(gastos.fixos)}</p>}
                  {gastos.fixosList.length > 0 ? (
                    <ul className="space-y-1.5 mb-4">
                      {gastos.fixosList.slice(0, 3).map((g, i) => (
                        <li key={i} className="flex justify-between text-xs">
                          <span className="text-muted-foreground truncate mr-2">{g.descricao}</span>
                          <span className="text-foreground/80 font-medium whitespace-nowrap">{fmt(g.valor)}</span>
                        </li>
                      ))}
                      {gastos.fixosList.length > 3 && (
                        <li className="text-xs text-muted-foreground/60">...e mais {gastos.fixosList.length - 3}</li>
                      )}
                    </ul>
                  ) : (
                    <p className="text-xs text-muted-foreground leading-relaxed mb-4 text-center">
                      Nenhum gasto mensal cadastrado. Adicione seus gastos recorrentes como aluguel, energia e salários para visualizar o resumo aqui.
                    </p>
                  )}
                </div>
              {temAcesso("gastos") ? (
                <button
                  onClick={() => navigate("/gastos-financeiros")}
                  className="w-full rounded-xl border border-border bg-muted px-4 py-2.5 text-xs font-bold text-foreground/80 hover:bg-secondary transition-colors"
                >
                  {gastos.fixosList.length > 0 ? "Acessar gastos mensais" : "Adicionar gasto mensal"}
                </button>
              ) : (
                <button
                  onClick={() => toast.error("Gestão financeira não disponível no seu plano. Faça upgrade.", { action: { label: "Ver planos", onClick: () => navigate("/upgrade") } })}
                  className="w-full rounded-xl border border-border bg-card px-4 py-2.5 text-xs font-bold text-muted-foreground flex items-center justify-center gap-2"
                >
                  <Lock className="h-3 w-3" /> Disponível no Crescimento
                </button>
              )}
              </div>

              {/* Card 2 — Gastos do Dia a Dia */}
              <div className="rounded-[2rem] border border-border bg-card/50 p-6 flex flex-col justify-between min-h-[200px]">
                <div>
                  <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest mb-1">Gastos do Dia a Dia</p>
                  {showSkeleton ? <NumberSkeleton size="lg" className="mt-1" /> : <p className="text-3xl font-black text-foreground mb-4">{fmt(gastos.variaveis)}</p>}
                  {gastos.variaveisList.length > 0 ? (
                    <ul className="space-y-1.5 mb-4">
                      {gastos.variaveisList.slice(0, 3).map((g, i) => (
                        <li key={i} className="flex justify-between text-xs">
                          <span className="text-muted-foreground truncate mr-2">{g.descricao}</span>
                          <span className="text-foreground/80 font-medium whitespace-nowrap">{fmt(g.valor)}</span>
                        </li>
                      ))}
                      {gastos.variaveisList.length > 3 && (
                        <li className="text-xs text-muted-foreground/60">...e mais {gastos.variaveisList.length - 3}</li>
                      )}
                    </ul>
                  ) : (
                    <p className="text-xs text-muted-foreground leading-relaxed mb-4 text-center">
                      Nenhum gasto do dia a dia cadastrado. Adicione gastos como insumos extras e despesas pontuais para acompanhá-los aqui.
                    </p>
                  )}
                </div>
              {temAcesso("gastos") ? (
                <button
                  onClick={() => navigate("/gastos-financeiros")}
                  className="w-full rounded-xl border border-border bg-muted px-4 py-2.5 text-xs font-bold text-foreground/80 hover:bg-secondary transition-colors"
                >
                  {gastos.variaveisList.length > 0 ? "Acessar gastos do dia a dia" : "Adicionar gasto do dia a dia"}
                </button>
              ) : (
                <button
                  onClick={() => toast.error("Gestão financeira não disponível no seu plano. Faça upgrade.", { action: { label: "Ver planos", onClick: () => navigate("/upgrade") } })}
                  className="w-full rounded-xl border border-border bg-card px-4 py-2.5 text-xs font-bold text-muted-foreground flex items-center justify-center gap-2"
                >
                  <Lock className="h-3 w-3" /> Disponível no Crescimento
                </button>
              )}
              </div>

              {/* Card 3 — Total de Gastos */}
              <div className="rounded-[2rem] border border-border bg-card/50 p-6 flex flex-col justify-center min-h-[200px]">
                <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest mb-1">Total de Gastos</p>
                {showSkeleton ? <NumberSkeleton size="xl" className="mt-1" /> : (
                  <p className={`text-4xl font-black ${(gastos.fixos + gastos.variaveis) > 0 ? "text-red-400" : "text-foreground"}`}>
                    {fmt(gastos.fixos + gastos.variaveis)}
                  </p>
                )}
                <p className="text-xs text-muted-foreground mt-2">Mensais + Dia a dia do ciclo</p>
              </div>

              {/* Card 4 — Imposto Estimado ou CTA */}
              {impostoConfig ? (
                <div className="rounded-[2rem] border border-border bg-card/50 p-6 flex flex-col justify-center min-h-[200px]">
                  <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest mb-1">Imposto Estimado</p>
                  {impostoConfig.faturamentoMensal > 0 ? (
                    <>
                      <p className="text-4xl font-black text-red-400 mb-3">{fmt(impostoConfig.valor)}</p>
                      <p className="text-xs text-muted-foreground leading-relaxed">
                        Baseado no seu imposto de <span className="text-foreground font-bold">{impostoConfig.percentual}%</span> e no faturamento mensal de{" "}
                        <span className="text-foreground font-bold">{fmt(impostoConfig.faturamentoMensal)}</span>, você vai declarar{" "}
                        <span className="text-orange-400 font-bold">{fmt(impostoConfig.valor)}</span>
                      </p>
                    </>
                  ) : (
                    <p className="text-xs text-muted-foreground leading-relaxed text-center mt-2">
                      Você ainda não possui faturamento no mês. Assim que as primeiras vendas forem registradas, o imposto estimado aparecerá aqui automaticamente.
                    </p>
                  )}
                </div>
              ) : (
                <div className="rounded-[2rem] border border-dashed border-border bg-card/20 p-6 flex flex-col items-center justify-center min-h-[200px]">
                  <AlertTriangle className="h-8 w-8 text-muted-foreground/50 mb-3" />
                  <p className="text-sm text-muted-foreground text-center mb-4">Nenhuma alíquota de imposto configurada</p>
                  <button
                    onClick={() => navigate("/configuracoes")}
                    className="rounded-xl bg-orange-500 px-5 py-2.5 text-xs font-bold text-white hover:bg-orange-400 transition-colors"
                  >
                    Configure sua alíquota de imposto
                  </button>
                </div>
              )}
            </div>

            {/* ── ROW 2: Vendas Totais + Gastos Totais + Comandas Abertas ── */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6" data-tour="quick-actions">

            {/* Vendas Totais */}
            <div className="w-full min-w-0">
              <div className="rounded-[2.5rem] border border-border bg-muted p-6 flex flex-col justify-between h-full min-h-[180px] transition-all hover:-translate-y-1 w-full min-w-0">
                <div className="flex justify-between items-start">
                  <div className="flex items-center gap-2">
                    <UtensilsCrossed className="w-5 h-5 text-orange-400" />
                    <span className="text-xs font-bold text-muted-foreground uppercase tracking-wide">Vendas Totais</span>
                  </div>
                  <span className="text-xs font-bold bg-secondary px-2 py-1 rounded-lg text-muted-foreground">Mês</span>
                </div>
                <div className="mt-4">
                  {showSkeleton ? <NumberSkeleton size="xl" /> : <p className="text-4xl font-black text-foreground whitespace-nowrap">{realizado.qtdVendas}</p>}
                  <p className="text-xs text-muted-foreground mt-1">Pedidos fechados no mês</p>
                </div>
                <div className="mt-4 border-t border-border pt-4 flex items-center justify-between">
                  <div>
                    <p className="text-xs text-muted-foreground">Ticket Médio</p>
                    {showSkeleton ? <NumberSkeleton size="sm" /> : <p className="text-sm font-bold text-foreground/80">{fmt(realizado.ticketMedio)}</p>}
                  </div>
                  <div className="text-right">
                    <p className="text-xs text-muted-foreground">Média/dia</p>
                    <p className="text-sm font-bold text-foreground/80">{diasPassados > 0 ? (realizado.qtdVendas / diasPassados).toFixed(1) : "0"} pedidos</p>
                  </div>
                </div>
              </div>
            </div>

            {/* Gastos Totais */}
            <div className="w-full min-w-0">
              <div className="rounded-[2.5rem] border border-border bg-card p-6 flex flex-col justify-between h-full min-h-[180px] transition-all hover:-translate-y-1 w-full min-w-0">
                <div className="flex justify-between items-start">
                  <div className="flex items-center gap-2">
                    <PieChart className="w-5 h-5 text-indigo-400" />
                    <span className="text-xs font-bold text-muted-foreground uppercase tracking-wide">Gastos Totais</span>
                  </div>
                  <span className="text-xs font-bold bg-secondary px-2 py-1 rounded-lg text-muted-foreground">Mês</span>
                </div>
                <div className="mt-4">
                  {showSkeleton ? <NumberSkeleton size="xl" /> : <p className="text-4xl font-black text-foreground whitespace-nowrap">{fmtShort(gastos.fixos + gastos.variaveis)}</p>}
                  <p className="text-xs text-muted-foreground mt-1">Mensais + Dia a dia</p>
                </div>
                <div className="mt-4 border-t border-border pt-4 flex items-center justify-between">
                  <div>
                    <p className="text-xs text-muted-foreground">Mensais</p>
                    {showSkeleton ? <NumberSkeleton size="sm" /> : <p className="text-sm font-bold text-foreground/80">{fmtShort(gastos.fixos)}</p>}
                  </div>
                  <div className="text-right">
                    <p className="text-xs text-muted-foreground">Dia a dia</p>
                    {showSkeleton ? <NumberSkeleton size="sm" /> : <p className="text-sm font-bold text-foreground/80">{fmtShort(gastos.variaveis)}</p>}
                  </div>
                </div>
              </div>
            </div>

            {/* Comandas Abertas */}
            <div className="w-full min-w-0">
              <div className="rounded-[2.5rem] border border-border bg-card p-6 flex flex-col justify-between h-full min-h-[180px] transition-all hover:-translate-y-1 w-full min-w-0">
                <div className="flex justify-between items-start">
                  <div className="flex items-center gap-2">
                    <ChefHat className="w-5 h-5 text-orange-400" />
                    <span className="text-xs font-bold text-muted-foreground uppercase tracking-wide">Comandas Abertas</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {comandasAbertas > 0 && <div className="h-2 w-2 rounded-full bg-orange-500 animate-pulse" />}
                    <span className="text-xs font-bold bg-secondary px-2 py-1 rounded-lg text-muted-foreground">Agora</span>
                  </div>
                </div>
                <div className="mt-4">
                  {showSkeleton ? <NumberSkeleton size="xl" /> : <p className="text-4xl font-black text-foreground">{comandasAbertas}</p>}
                  <p className="text-xs text-muted-foreground mt-1">{comandasAbertas === 0 ? "Nenhuma comanda em aberto" : "Mesas/pedidos em andamento"}</p>
                </div>
                <div className="mt-4 border-t border-border pt-4 flex items-center justify-between">
                  <div>
                    <p className="text-xs text-muted-foreground">Ciclo atual</p>
                    <p className="text-sm font-bold text-foreground/80">{diasRestantes} dias restantes</p>
                  </div>
                  <div className="text-right">
                    <p className="text-xs text-muted-foreground">Progresso</p>
                    <p className="text-sm font-bold text-foreground/80">Dia {diasPassados}/{totalDias}</p>
                  </div>
                </div>
              </div>
            </div>

            </div>
          </div>
        ) : (
          // Visão Operacional
          <div className="flex flex-col items-center justify-center py-20 rounded-[3rem] border border-border bg-card/50">
            <ChefHat className="h-16 w-16 text-orange-400 mb-4 opacity-80" />
            <h2 className="text-2xl font-bold text-foreground">Área Operacional</h2>
            <p className="text-muted-foreground max-w-md text-center mt-2">
              Você tem <span className="text-foreground font-bold">{comandasAbertas}</span> comandas abertas no momento.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
