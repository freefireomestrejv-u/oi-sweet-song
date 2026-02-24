import React, { useState, useEffect, useCallback, useRef } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import {
  MoreHorizontal, CheckCircle2, Flame, TrendingDown, Zap,
  LayoutGrid, ChevronDown, CreditCard, UtensilsCrossed, Users,
  PieChart, ChefHat, AlertTriangle,
} from "lucide-react";
import {
  format, startOfMonth, endOfMonth, differenceInDays,
  eachDayOfInterval,
} from "date-fns";
import { ptBR } from "date-fns/locale";
import {
  ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip, CartesianGrid,
} from "recharts";
import { useAuth } from "@/hooks/useAuth";
import { useUnidades } from "@/hooks/useUnidades";
import { supabase } from "@/integrations/supabase/client";
import { formatBRL, formatBRLShort } from "@/utils/format";
import { toast } from "sonner";


// ── Helpers ────────────────────────────────────────────────────────────────
const fmt = formatBRL;
const fmtShort = formatBRLShort;

// ── HeroCard ──────────────────────────────────────────────────────────────
function HeroCard({ faturamento, lucro, variacaoMensal }: { faturamento: number; lucro: number; variacaoMensal?: number }) {
  const up = variacaoMensal != null && variacaoMensal >= 0;
  const cardStyle = { padding: "1.25rem 1.5rem" };
  const numStyle: React.CSSProperties = { fontSize: "clamp(1.75rem, 3.5vw, 3.5rem)", marginTop: "0.25rem", lineHeight: 1 };
  return (
    <div className="flex flex-col gap-4 h-full">
      {/* Card verde — Faturamento */}
      <div className="flex flex-col flex-1 justify-center rounded-[2.5rem] bg-lime-400 text-black" style={cardStyle}>
        <div className="flex items-center gap-2">
          <p className="text-xs font-black uppercase tracking-widest opacity-60">Faturamento</p>
          {variacaoMensal != null && (
            <span className={`shrink-0 rounded-full px-3 py-1 text-xs font-bold ${up ? "bg-black/10" : "bg-black/20"}`}>
              {up ? "+" : ""}{variacaoMensal.toFixed(1)}%
            </span>
          )}
        </div>
        <h2 className="font-black tracking-tight whitespace-nowrap" style={numStyle}>
          {fmtShort(faturamento)}
        </h2>
      </div>

      {/* Card escuro — Lucro Líquido */}
      <div className="flex flex-col flex-1 justify-center rounded-[2.5rem] border border-zinc-800 bg-zinc-900" style={cardStyle}>
        <p className="text-xs font-black uppercase tracking-widest text-lime-400">Lucro Líquido</p>
        <p className="font-black text-white whitespace-nowrap" style={numStyle}>{fmtShort(lucro)}</p>
      </div>
    </div>
  );
}

// ── ChartCard ─────────────────────────────────────────────────────────────
function ChartCard({ data }: { data: { data: string; atual: number; anterior: number }[] }) {
  return (
    <div className="flex h-full flex-col rounded-[2.5rem] border border-zinc-800 bg-zinc-900/30 p-6 backdrop-blur-md">
      <div className="mb-4 flex items-center justify-between">
        <h3 className="text-lg font-bold text-white">Faturamento Diário</h3>
        <div className="flex items-center gap-3 text-xs text-zinc-500">
          <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-lime-400 inline-block" /> Atual</span>
          <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-zinc-600 inline-block" /> Anterior</span>
        </div>
      </div>
      <ResponsiveContainer width="100%" height={220}>
        <AreaChart data={data} margin={{ top: 5, right: 5, left: 0, bottom: 0 }}>
          <defs>
            <linearGradient id="gradAtual" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#a3e635" stopOpacity={0.3} />
              <stop offset="95%" stopColor="#a3e635" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke="#27272a" />
          <XAxis dataKey="data" tick={{ fill: "#71717a", fontSize: 11 }} axisLine={false} tickLine={false} />
          <YAxis tick={{ fill: "#71717a", fontSize: 11 }} axisLine={false} tickLine={false} tickFormatter={v => fmtShort(v)} width={60} />
          <Tooltip
            contentStyle={{ background: "#18181b", border: "1px solid #3f3f46", borderRadius: "12px", color: "#fff" }}
            formatter={(v: number) => [fmt(v)]}
          />
          <Area type="monotone" dataKey="anterior" stroke="#52525b" strokeWidth={1.5} fill="none" dot={false} />
          <Area type="monotone" dataKey="atual" stroke="#a3e635" strokeWidth={2.5} fill="url(#gradAtual)" dot={false} />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

// ── Stat Block ─────────────────────────────────────────────────────────────

function StatBlock({ icon: Icon, label, value, sub, color = "zinc" }: {
  icon: React.ElementType; label: string; value: string | number; sub?: string; color?: "zinc" | "white" | "dark";
}) {
  const colors = {
    zinc:  "bg-zinc-900/50 border-zinc-800 text-white",
    white: "bg-zinc-700/60 border-zinc-600 text-white",
    dark:  "bg-black border-zinc-800 text-white",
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
    <div className="flex flex-col rounded-[2.5rem] border border-zinc-800 bg-zinc-900/30 p-6 backdrop-blur-md h-full">
      <div className="mb-6 flex items-center justify-between">
        <h3 className="text-lg font-bold text-white">Meta Mensal</h3>
        <div className="flex items-center gap-2">
          <div className="rounded-full bg-zinc-800 px-3 py-1 text-xs text-zinc-400">{percent.toFixed(0)}%</div>
          <button className="text-xs text-lime-400 hover:underline font-medium" onClick={() => navigate("/metas")}>Ver →</button>
        </div>
      </div>

      <div className="relative mb-6 h-4 rounded-full bg-zinc-800">
        <div
          className="h-full rounded-full bg-gradient-to-r from-lime-400 to-emerald-400 transition-all duration-1000"
          style={{ width: `${percent}%` }}
        />
      </div>

      <div className="flex justify-between border-t border-zinc-800 pt-4">
        <div>
          <p className="text-xs text-zinc-500 uppercase">Realizado</p>
          <p className="text-lg font-bold text-white">{fmt(atual)}</p>
        </div>
        <div className="text-right">
          <p className="text-xs text-zinc-500 uppercase">Meta</p>
          <p className="text-lg font-bold text-zinc-300">{fmt(meta)}</p>
        </div>
      </div>
    </div>
  );
}

// ── Alert Banner ──────────────────────────────────────────────────────────
function AlertBanner({ type, msg }: { type: "success" | "warning" | "danger" | "info"; msg: string }) {
  const config = {
    success: { icon: CheckCircle2, color: "text-lime-400",     bg: "bg-lime-400/10 border-lime-400/20" },
    warning: { icon: Flame,        color: "text-yellow-400",   bg: "bg-yellow-400/10 border-yellow-400/20" },
    danger:  { icon: TrendingDown, color: "text-red-400",      bg: "bg-red-400/10 border-red-400/20" },
    info:    { icon: Zap,          color: "text-indigo-400",   bg: "bg-indigo-400/10 border-indigo-400/20" },
  }[type];
  const Icon = config.icon;
  return (
    <div className={`flex items-start gap-3 p-4 rounded-2xl border ${config.bg}`}>
      <Icon className={`h-4 w-4 shrink-0 mt-0.5 ${config.color}`} />
      <p className="text-xs text-zinc-200 leading-relaxed">{msg}</p>
    </div>
  );
}

// ── Main ──────────────────────────────────────────────────────────────────
export default function Dashboard() {
  const { usuario, loading } = useAuth();
  const { isGrupo, estabelecimentoAtivoId } = useUnidades();
  const navigate = useNavigate();

  const [realizado, setRealizado] = useState({ faturamento: 0, lucro: 0, ticketMedio: 0, qtdVendas: 0 });
  const [gastos, setGastos] = useState({ fixos: 0, variaveis: 0 });
  const [chartData, setChartData] = useState<{ data: string; atual: number; anterior: number }[]>([]);
  const [metaMensal, setMetaMensal] = useState<{ valor_meta: number } | null>(null);
  const [comandasAbertas, setComandasAbertas] = useState(0);
  const [loadingFin, setLoadingFin] = useState(true);
  const [diaFechamento, setDiaFechamento] = useState<number | null>(null);
  const [fetchError, setFetchError] = useState(false);
  const onboardingChecked = true;

  const fetchFinanceiro = useCallback(async () => {
    try {
      const hoje = new Date();
      const estabFilter = estabelecimentoAtivoId ?? usuario?.estabelecimento_id;

      // 1. Buscar config primeiro para determinar datas do ciclo
      const configRes = await supabase.from("configuracoes_financeiras")
        .select("tipo_imposto, percentual_imposto, valor_das, dia_fechamento")
        .eq("estabelecimento_id", estabFilter!)
        .limit(1).maybeSingle();
      const cfg = configRes.data as any;
      const dia = cfg?.dia_fechamento ?? 1;

      // 2. Calcular início/fim do ciclo atual com base no dia_fechamento
      let inicioCiclo: Date, fimCiclo: Date;
      if (dia === 1) {
        inicioCiclo = startOfMonth(hoje);
        fimCiclo = endOfMonth(hoje);
      } else {
        const fechamentoEsteMes = new Date(hoje.getFullYear(), hoje.getMonth(), dia);
        if (hoje < fechamentoEsteMes) {
          inicioCiclo = new Date(hoje.getFullYear(), hoje.getMonth() - 1, dia);
          fimCiclo = new Date(fechamentoEsteMes.getTime() - 1); // dia anterior ao fechamento
        } else {
          inicioCiclo = fechamentoEsteMes;
          const proximoFechamento = new Date(hoje.getFullYear(), hoje.getMonth() + 1, dia);
          fimCiclo = new Date(proximoFechamento.getTime() - 1);
        }
      }

      // Ciclo anterior (mesma duração, período imediatamente anterior)
      const duracao = fimCiclo.getTime() - inicioCiclo.getTime();
      const inicioCicloAnt = new Date(inicioCiclo.getTime() - duracao - 86400000);
      const fimCicloAnt = new Date(inicioCiclo.getTime() - 1);

      // 3. Buscar dados financeiros usando datas do ciclo
      const [pagRes, pagAntRes, metaRes, fixosRes, variaveisRes, comandasRes, abertas, vrRes, vrAntRes] = await Promise.all([
        supabase.from("pagamentos").select("valor, criado_em").eq("estabelecimento_id", estabFilter!).gte("criado_em", inicioCiclo.toISOString()).lte("criado_em", fimCiclo.toISOString()),
        supabase.from("pagamentos").select("valor, criado_em").eq("estabelecimento_id", estabFilter!).gte("criado_em", inicioCicloAnt.toISOString()).lte("criado_em", fimCicloAnt.toISOString()),
        supabase.from("metas_financeiras" as any).select("valor_meta").eq("estabelecimento_id", estabFilter!).eq("tipo", "faturamento_bruto").eq("periodo", "mensal").eq("ativo", true).limit(1).maybeSingle(),
        supabase.from("gastos_fixos").select("valor").eq("estabelecimento_id", estabFilter!).eq("ativo", true),
        supabase.from("gastos_variaveis").select("valor, data_referencia").eq("estabelecimento_id", estabFilter!).gte("data_referencia", format(inicioCiclo, "yyyy-MM-dd")).lte("data_referencia", format(fimCiclo, "yyyy-MM-dd")),
        supabase.from("comandas").select("valor_total, created_at").eq("estabelecimento_id", estabFilter!).gte("created_at", inicioCiclo.toISOString()).lte("created_at", fimCiclo.toISOString()).eq("status", "fechada"),
        supabase.from("comandas").select("id", { count: "exact", head: true }).eq("estabelecimento_id", estabFilter!).eq("status", "aberta"),
        // Vendas rápidas - ciclo atual
        supabase.from("vendas_rapidas" as any).select("valor_total, created_at").eq("estabelecimento_id", estabFilter!).gte("created_at", inicioCiclo.toISOString()).lte("created_at", fimCiclo.toISOString()),
        // Vendas rápidas - ciclo anterior
        supabase.from("vendas_rapidas" as any).select("valor_total, created_at").eq("estabelecimento_id", estabFilter!).gte("created_at", inicioCicloAnt.toISOString()).lte("created_at", fimCicloAnt.toISOString()),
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

      // Imposto calculado sobre o faturamento TOTAL do ciclo
      let imposto = 0;
      if (cfg?.tipo_imposto === "percentual") imposto = (faturamento * Number(cfg.percentual_imposto ?? 0)) / 100;
      else if (cfg?.tipo_imposto === "fixo") imposto = Number(cfg.valor_das ?? 0);
      const lucro = faturamento - imposto - totalFixos - totalVar;
      const qtdVendas = (comandasRes.data ?? []).length + vendasRapidas.length;
      const ticketMedio = qtdVendas > 0 ? faturamento / qtdVendas : 0;
      const variacaoMensal = fatAnterior > 0 ? ((faturamento - fatAnterior) / fatAnterior) * 100 : undefined;

      setRealizado({ faturamento, lucro, ticketMedio, qtdVendas });
      setGastos({ fixos: totalFixos, variaveis: totalVar });
      setMetaMensal(metaRes.data ? { valor_meta: Number((metaRes.data as any).valor_meta) } : null);
      setComandasAbertas(abertas.count ?? 0);
      setDiaFechamento(cfg?.dia_fechamento ?? null);
      setVariacaoMensal(variacaoMensal);

      // Chart — usa datas do ciclo (pagamentos + vendas rápidas)
      const diasCiclo = eachDayOfInterval({ start: inicioCiclo, end: hoje > fimCiclo ? fimCiclo : hoje });
      const porDia: Record<string, number> = {};
      const porDiaAnt: Record<string, number> = {};
      pags.forEach((p: any) => { const d = format(new Date(p.criado_em), "dd"); porDia[d] = (porDia[d] ?? 0) + Number(p.valor); });
      vendasRapidas.forEach((v: any) => { const d = format(new Date(v.created_at), "dd"); porDia[d] = (porDia[d] ?? 0) + Number(v.valor_total); });
      pagsAnt.forEach((p: any) => { const d = format(new Date(p.criado_em), "dd"); porDiaAnt[d] = (porDiaAnt[d] ?? 0) + Number(p.valor); });
      vendasRapidasAnt.forEach((v: any) => { const d = format(new Date(v.created_at), "dd"); porDiaAnt[d] = (porDiaAnt[d] ?? 0) + Number(v.valor_total); });
      setChartData(diasCiclo.map(d => ({ data: format(d, "dd"), atual: porDia[format(d, "dd")] ?? 0, anterior: porDiaAnt[format(d, "dd")] ?? 0 })));
    } catch (err: any) {
      toast.error(err?.message ?? "Erro ao carregar dados financeiros");
      setFetchError(true);
    } finally { setLoadingFin(false); }
  }, [estabelecimentoAtivoId]);

  const [variacaoMensal, setVariacaoMensal] = useState<number | undefined>(undefined);

  // Debounced realtime
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const debouncedFetch = useCallback(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => fetchFinanceiro(), 1500);
  }, [fetchFinanceiro]);

  useEffect(() => {
    if (!usuario) return;
    const channel = supabase
      .channel("dashboard-realtime")
      .on("postgres_changes", { event: "*", schema: "public", table: "pagamentos" }, debouncedFetch)
      .on("postgres_changes", { event: "*", schema: "public", table: "comandas" }, debouncedFetch)
      .on("postgres_changes", { event: "*", schema: "public", table: "vendas_rapidas" }, debouncedFetch)
      .subscribe();
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
      supabase.removeChannel(channel);
    };
  }, [usuario, debouncedFetch]);

  useEffect(() => { if (usuario && estabelecimentoAtivoId) fetchFinanceiro(); }, [usuario, estabelecimentoAtivoId, fetchFinanceiro]);

  if (loading || loadingFin || !onboardingChecked) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="h-10 w-10 animate-spin rounded-full border-4 border-primary border-t-transparent" />
      </div>
    );
  }


  if (!usuario) return <Navigate to="/login" replace />;

  const isAdmin = usuario.tipo === "admin";
  const hoje = new Date();

  // Calcular datas do ciclo para projeção (mesma lógica do fetchFinanceiro)
  const dia = diaFechamento ?? 1;
  let inicioCicloCalc: Date, fimCicloCalc: Date;
  if (dia === 1) {
    inicioCicloCalc = startOfMonth(hoje);
    fimCicloCalc = endOfMonth(hoje);
  } else {
    const fechamentoEsteMes = new Date(hoje.getFullYear(), hoje.getMonth(), dia);
    if (hoje < fechamentoEsteMes) {
      inicioCicloCalc = new Date(hoje.getFullYear(), hoje.getMonth() - 1, dia);
      fimCicloCalc = new Date(fechamentoEsteMes.getTime() - 1);
    } else {
      inicioCicloCalc = fechamentoEsteMes;
      const proximoFechamento = new Date(hoje.getFullYear(), hoje.getMonth() + 1, dia);
      fimCicloCalc = new Date(proximoFechamento.getTime() - 1);
    }
  }

  const diasPassados = differenceInDays(hoje, inicioCicloCalc) + 1;
  const totalDias = differenceInDays(fimCicloCalc, inicioCicloCalc) + 1;
  const projecao = diasPassados > 0 ? (realizado.faturamento / diasPassados) * totalDias : 0;
  const pctMeta = metaMensal ? Math.min((realizado.faturamento / metaMensal.valor_meta) * 100, 100) : null;
  const mesNome = format(hoje, "MMMM", { locale: ptBR });

  const calcFimCiclo = () => {
    return fimCicloCalc;
  };
  const diasRestantes = differenceInDays(calcFimCiclo(), hoje);

  const alertMsg = (() => {
    if (!metaMensal) return null;
    if (pctMeta! >= 100) return { type: "success" as const, msg: "🎉 Meta atingida! Você superou o objetivo deste mês. Continue assim!" };
    if (projecao >= metaMensal.valor_meta) return { type: "warning" as const, msg: `🔥 Ritmo excelente! A projeção de ${fmt(projecao)} indica que você vai superar a meta.` };
    if (pctMeta! >= 70) return { type: "danger" as const, msg: `⚠️ Projeção atual (${fmt(projecao)}) abaixo da meta. Faltam ${fmt(metaMensal.valor_meta - projecao)}.` };
    return { type: "danger" as const, msg: `🧯 Abaixo da meta. Projeção: ${fmt(projecao)} de ${fmt(metaMensal.valor_meta)}.` };
  })();

  return (
    <div className="min-h-screen bg-[#09090b] p-4 font-sans text-zinc-100 sm:p-6 lg:p-8 selection:bg-lime-400 selection:text-black">
      <div className="mx-auto max-w-[1400px]">

        {/* Header */}
        <header className="mb-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-lime-400 text-black">
              <LayoutGrid className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-xl font-bold leading-tight text-white">Financeiro</h1>
              <p className="text-xs text-zinc-500 capitalize">{mesNome} · Dia {diasPassados}/{totalDias}</p>
            </div>
          </div>

        </header>

        {/* Greeting */}
        <div className="mb-8">
          <h1 className="text-3xl md:text-5xl font-light text-white">
            Veja seus resultados, <span className="font-bold text-lime-400">{usuario.nome.split(" ")[0]}</span>
          </h1>
          <p className="mt-2 text-zinc-400 capitalize">{format(hoje, "MMMM 'de' yyyy", { locale: ptBR })} · Resumo financeiro da unidade.</p>
        </div>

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
              <div className="w-full min-w-0 lg:flex-[1.5]">
                <HeroCard
                  faturamento={realizado.faturamento}
                  lucro={realizado.lucro}
                  variacaoMensal={variacaoMensal}
                />
              </div>

              {/* Chart — encolhe proporcionalmente */}
              <div className="w-full min-w-0 lg:flex-[1] lg:min-w-[280px] min-h-[300px]">
                <ChartCard data={chartData} />
              </div>
            </div>

            {/* ── ROW 2: Vendas Totais + Gastos Totais + Comandas Abertas ── */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

            {/* Vendas Totais */}
            <div className="w-full min-w-0">
              <div className="rounded-[2.5rem] border border-zinc-800 bg-zinc-700/60 p-6 flex flex-col justify-between h-full min-h-[180px] transition-all hover:-translate-y-1 w-full min-w-0">
                <div className="flex justify-between items-start">
                  <div className="flex items-center gap-2">
                    <UtensilsCrossed className="w-5 h-5 text-lime-400" />
                    <span className="text-xs font-bold text-zinc-400 uppercase tracking-wide">Vendas Totais</span>
                  </div>
                  <span className="text-xs font-bold bg-zinc-800 px-2 py-1 rounded-lg text-zinc-400">Mês</span>
                </div>
                <div className="mt-4">
                  <p className="text-4xl font-black text-white whitespace-nowrap">{realizado.qtdVendas}</p>
                  <p className="text-xs text-zinc-500 mt-1">Pedidos fechados no mês</p>
                </div>
                <div className="mt-4 border-t border-zinc-700 pt-4 flex items-center justify-between">
                  <div>
                    <p className="text-xs text-zinc-500">Ticket Médio</p>
                    <p className="text-sm font-bold text-zinc-200">{fmt(realizado.ticketMedio)}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-xs text-zinc-500">Média/dia</p>
                    <p className="text-sm font-bold text-zinc-200">{diasPassados > 0 ? (realizado.qtdVendas / diasPassados).toFixed(1) : "0"} pedidos</p>
                  </div>
                </div>
              </div>
            </div>

            {/* Gastos Totais */}
            <div className="w-full min-w-0">
              <div className="rounded-[2.5rem] border border-zinc-800 bg-zinc-900 p-6 flex flex-col justify-between h-full min-h-[180px] transition-all hover:-translate-y-1 w-full min-w-0">
                <div className="flex justify-between items-start">
                  <div className="flex items-center gap-2">
                    <PieChart className="w-5 h-5 text-indigo-400" />
                    <span className="text-xs font-bold text-zinc-400 uppercase tracking-wide">Gastos Totais</span>
                  </div>
                  <span className="text-xs font-bold bg-zinc-800 px-2 py-1 rounded-lg text-zinc-400">Mês</span>
                </div>
                <div className="mt-4">
                  <p className="text-4xl font-black text-white whitespace-nowrap">{fmtShort(gastos.fixos + gastos.variaveis)}</p>
                  <p className="text-xs text-zinc-500 mt-1">Fixos + Variáveis</p>
                </div>
                <div className="mt-4 border-t border-zinc-700 pt-4 flex items-center justify-between">
                  <div>
                    <p className="text-xs text-zinc-500">Fixos</p>
                    <p className="text-sm font-bold text-zinc-200">{fmtShort(gastos.fixos)}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-xs text-zinc-500">Variáveis</p>
                    <p className="text-sm font-bold text-zinc-200">{fmtShort(gastos.variaveis)}</p>
                  </div>
                </div>
              </div>
            </div>

            {/* Comandas Abertas */}
            <div className="w-full min-w-0">
              <div className="rounded-[2.5rem] border border-zinc-800 bg-zinc-900 p-6 flex flex-col justify-between h-full min-h-[180px] transition-all hover:-translate-y-1 w-full min-w-0">
                <div className="flex justify-between items-start">
                  <div className="flex items-center gap-2">
                    <ChefHat className="w-5 h-5 text-emerald-400" />
                    <span className="text-xs font-bold text-zinc-400 uppercase tracking-wide">Comandas Abertas</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {comandasAbertas > 0 && <div className="h-2 w-2 rounded-full bg-green-500 animate-pulse" />}
                    <span className="text-xs font-bold bg-zinc-800 px-2 py-1 rounded-lg text-zinc-400">Agora</span>
                  </div>
                </div>
                <div className="mt-4">
                  <p className="text-4xl font-black text-white">{comandasAbertas}</p>
                  <p className="text-xs text-zinc-500 mt-1">{comandasAbertas === 0 ? "Nenhuma comanda em aberto" : "Mesas/pedidos em andamento"}</p>
                </div>
                <div className="mt-4 border-t border-zinc-700 pt-4 flex items-center justify-between">
                  <div>
                    <p className="text-xs text-zinc-500">Ciclo atual</p>
                    <p className="text-sm font-bold text-zinc-200">{diasRestantes} dias restantes</p>
                  </div>
                  <div className="text-right">
                    <p className="text-xs text-zinc-500">Progresso</p>
                    <p className="text-sm font-bold text-zinc-200">Dia {diasPassados}/{totalDias}</p>
                  </div>
                </div>
              </div>
            </div>

            </div>
          </div>
        ) : (
          // Visão Operacional
          <div className="flex flex-col items-center justify-center py-20 rounded-[3rem] border border-zinc-800 bg-zinc-900/50">
            <ChefHat className="h-16 w-16 text-lime-400 mb-4 opacity-80" />
            <h2 className="text-2xl font-bold text-white">Área Operacional</h2>
            <p className="text-zinc-500 max-w-md text-center mt-2">
              Você tem <span className="text-white font-bold">{comandasAbertas}</span> comandas abertas no momento.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
