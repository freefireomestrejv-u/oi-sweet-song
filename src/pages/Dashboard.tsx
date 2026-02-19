import { useState, useEffect, useCallback, useRef } from "react";
import { useAuth } from "@/hooks/useAuth";
import { useUnidades } from "@/hooks/useUnidades";
import { Navigate, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import {
  TrendingUp, TrendingDown, ArrowUpRight, ArrowDownRight,
  Wallet, MoreHorizontal, CreditCard, LayoutGrid,
  PieChart, ChevronDown, UtensilsCrossed, Users,
  ChefHat, AlertTriangle, Target, DollarSign, BarChart3,
  Flame, CheckCircle2, Zap, Clock, ShoppingBag,
} from "lucide-react";
import {
  AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid,
} from "recharts";
import {
  format, startOfMonth, endOfMonth, differenceInDays, eachDayOfInterval,
} from "date-fns";
import { ptBR } from "date-fns/locale";

// ── Helpers ───────────────────────────────────────────────────────────────
function fmt(val: number) {
  return `R$ ${Number(val).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}
function fmtShort(val: number) {
  if (val >= 1_000_000) return `${(val / 1_000_000).toFixed(1)}M`;
  if (val >= 1_000) return `${(val / 1000).toFixed(0)}k`;
  return val.toFixed(0);
}
function fmtPct(val: number) {
  return `${Number(val).toFixed(1)}%`;
}

// ── Animated counter ──────────────────────────────────────────────────────
function useCountUp(target: number, duration = 1200) {
  const [current, setCurrent] = useState(0);
  const rafRef = useRef<number>();
  useEffect(() => {
    const start = performance.now();
    function tick(now: number) {
      const elapsed = now - start;
      const progress = Math.min(elapsed / duration, 1);
      const ease = progress === 1 ? 1 : 1 - Math.pow(2, -10 * progress);
      setCurrent(target * ease);
      if (progress < 1) rafRef.current = requestAnimationFrame(tick);
    }
    rafRef.current = requestAnimationFrame(tick);
    return () => { if (rafRef.current) cancelAnimationFrame(rafRef.current); };
  }, [target, duration]);
  return current;
}

// ── Hero Card ─────────────────────────────────────────────────────────────
function HeroCard({ faturamento, lucro, variacaoMensal }: { faturamento: number; lucro: number; variacaoMensal?: number }) {
  const animFat = useCountUp(faturamento);
  const animLuc = useCountUp(lucro);
  const pos = (variacaoMensal ?? 0) >= 0;

  return (
    <div className="relative flex flex-col justify-between overflow-hidden rounded-[2.5rem] bg-[#a3e635] p-8 text-zinc-950 shadow-xl transition-transform hover:scale-[1.01] duration-500 h-full">
      <div className="absolute -right-10 -top-10 h-64 w-64 rounded-full bg-white/20 blur-3xl" />

      <div className="relative z-10 flex items-start justify-between">
        <div className="rounded-full bg-black/10 p-3 backdrop-blur-sm">
          <Wallet className="h-6 w-6 text-zinc-900" />
        </div>
        <div className="rounded-full bg-black/10 px-4 py-1.5 text-xs font-bold uppercase tracking-wider text-zinc-900 backdrop-blur-sm">
          Principal
        </div>
      </div>

      <div className="relative z-10 mt-8 space-y-1">
        <p className="text-sm font-bold uppercase tracking-widest opacity-60">Faturamento</p>
        <h2 className="text-4xl lg:text-5xl font-black tracking-tighter text-zinc-900 break-words">
          {fmt(animFat)}
        </h2>
      </div>

      <div className="relative z-10 mt-8 space-y-4">
        <div className="flex items-center gap-3 rounded-2xl bg-black/5 p-3 backdrop-blur-sm">
          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-black/10">
            <TrendingUp className="h-5 w-5" />
          </div>
          <div>
            <p className="text-xs font-bold uppercase opacity-60">Lucro Líquido</p>
            <p className="text-lg font-bold">{fmt(animLuc)}</p>
          </div>
        </div>

        {variacaoMensal !== undefined && (
          <div className="flex items-center gap-2 text-sm font-bold">
            <span className={`flex items-center rounded-full px-2 py-1 ${pos ? "bg-black/10" : "bg-red-500/20 text-red-900"}`}>
              {pos ? <ArrowUpRight className="mr-1 h-3 w-3" /> : <ArrowDownRight className="mr-1 h-3 w-3" />}
              {Math.abs(variacaoMensal).toFixed(1)}%
            </span>
            <span className="opacity-60">vs. mês anterior</span>
          </div>
        )}
      </div>
    </div>
  );
}

// ── Chart Card ────────────────────────────────────────────────────────────
function ChartCard({ data }: { data: { data: string; atual: number; anterior: number }[] }) {
  return (
    <div className="group relative flex flex-col justify-between overflow-hidden rounded-[2.5rem] border border-zinc-800 bg-zinc-900/50 p-6 backdrop-blur-xl h-full">
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h3 className="text-xl font-bold text-white">Fluxo de Caixa</h3>
          <p className="text-xs text-zinc-500">Receita diária</p>
        </div>
      </div>

      <div className="h-[200px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data} margin={{ top: 0, right: 0, left: -20, bottom: 0 }}>
            <defs>
              <linearGradient id="colorRevenue" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#a3e635" stopOpacity={0.3} />
                <stop offset="95%" stopColor="#a3e635" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid vertical={false} stroke="rgba(255,255,255,0.05)" strokeDasharray="3 3" />
            <XAxis dataKey="data" axisLine={false} tickLine={false} tick={{ fill: "#52525b", fontSize: 10 }} dy={10} minTickGap={30} />
            <YAxis axisLine={false} tickLine={false} tick={{ fill: "#52525b", fontSize: 10 }} tickFormatter={fmtShort} />
            <Tooltip
              contentStyle={{ backgroundColor: "#18181b", borderColor: "#27272a", borderRadius: "12px", color: "#fff" }}
              itemStyle={{ color: "#a3e635" }}
              cursor={{ stroke: "#3f3f46", strokeWidth: 1 }}
              formatter={(value: any) => [fmt(value), "Valor"]}
            />
            <Area type="monotone" dataKey="atual" name="Atual" stroke="#a3e635" strokeWidth={3} fillOpacity={1} fill="url(#colorRevenue)" />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

// ── Stat Block ────────────────────────────────────────────────────────────
function StatBlock({ icon: Icon, label, value, sub, color = "zinc" }: {
  icon: React.ElementType; label: string; value: string | number; sub?: string; color?: "zinc" | "white" | "dark";
}) {
  const colors = {
    zinc:  "bg-zinc-900/50 border-zinc-800 text-white",
    white: "bg-white text-black border-white",
    dark:  "bg-black border-zinc-800 text-white",
  }[color];
  return (
    <div className={`flex flex-col justify-between rounded-[2rem] border p-5 backdrop-blur-sm transition-all hover:-translate-y-1 ${colors}`}>
      <div className="flex items-start justify-between">
        <div className={`rounded-full p-2.5 ${color === "white" ? "bg-black/10" : "bg-white/10"}`}>
          <Icon className="h-5 w-5" />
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
  const { isGrupo } = useUnidades();
  const navigate = useNavigate();

  const [realizado, setRealizado] = useState({ faturamento: 0, lucro: 0, ticketMedio: 0, qtdVendas: 0 });
  const [gastos, setGastos] = useState({ fixos: 0, variaveis: 0 });
  const [chartData, setChartData] = useState<{ data: string; atual: number; anterior: number }[]>([]);
  const [metaMensal, setMetaMensal] = useState<{ valor_meta: number } | null>(null);
  const [comandasAbertas, setComandasAbertas] = useState(0);
  const [loadingFin, setLoadingFin] = useState(true);
  const [diaFechamento, setDiaFechamento] = useState<number | null>(null);

  const fetchFinanceiro = useCallback(async () => {
    try {
      const hoje = new Date();
      const inicioMes = startOfMonth(hoje);
      const fimMes = endOfMonth(hoje);
      const inicioMesAnt = startOfMonth(new Date(hoje.getFullYear(), hoje.getMonth() - 1, 1));
      const fimMesAnt = endOfMonth(new Date(hoje.getFullYear(), hoje.getMonth() - 1, 1));

      const [pagRes, pagAntRes, metaRes, fixosRes, variaveisRes, configRes, comandasRes, abertas] = await Promise.all([
        supabase.from("pagamentos").select("valor, criado_em").gte("criado_em", inicioMes.toISOString()).lte("criado_em", fimMes.toISOString()),
        supabase.from("pagamentos").select("valor, criado_em").gte("criado_em", inicioMesAnt.toISOString()).lte("criado_em", fimMesAnt.toISOString()),
        supabase.from("metas_financeiras" as any).select("valor_meta").eq("tipo", "faturamento_bruto").eq("periodo", "mensal").eq("ativo", true).limit(1).maybeSingle(),
        supabase.from("gastos_fixos").select("valor").eq("ativo", true),
        supabase.from("gastos_variaveis").select("valor, data_referencia").gte("data_referencia", format(inicioMes, "yyyy-MM-dd")).lte("data_referencia", format(fimMes, "yyyy-MM-dd")),
        supabase.from("configuracoes_financeiras").select("tipo_imposto, percentual_imposto, valor_das, dia_fechamento").limit(1).maybeSingle(),
        supabase.from("comandas").select("valor_total, created_at").gte("created_at", inicioMes.toISOString()).lte("created_at", fimMes.toISOString()).eq("status", "fechada"),
        supabase.from("comandas").select("id", { count: "exact", head: true }).eq("status", "aberta"),
      ]);

      const pags = pagRes.data ?? [];
      const pagsAnt = pagAntRes.data ?? [];
      const faturamento = pags.reduce((s: number, p: any) => s + Number(p.valor), 0);
      const fatAnterior = pagsAnt.reduce((s: number, p: any) => s + Number(p.valor), 0);
      const totalFixos = (fixosRes.data ?? []).reduce((s: number, g: any) => s + Number(g.valor), 0);
      const totalVar = (variaveisRes.data ?? []).reduce((s: number, g: any) => s + Number(g.valor), 0);
      const cfg = configRes.data as any;
      let imposto = 0;
      if (cfg?.tipo_imposto === "percentual") imposto = (faturamento * Number(cfg.percentual_imposto ?? 0)) / 100;
      else if (cfg?.tipo_imposto === "fixo") imposto = Number(cfg.valor_das ?? 0);
      const lucro = faturamento - imposto - totalFixos - totalVar;
      const qtdVendas = (comandasRes.data ?? []).length;
      const ticketMedio = qtdVendas > 0 ? faturamento / qtdVendas : 0;
      const variacaoMensal = fatAnterior > 0 ? ((faturamento - fatAnterior) / fatAnterior) * 100 : undefined;

      setRealizado({ faturamento, lucro, ticketMedio, qtdVendas });
      setGastos({ fixos: totalFixos, variaveis: totalVar });
      setMetaMensal(metaRes.data ? { valor_meta: Number((metaRes.data as any).valor_meta) } : null);
      setComandasAbertas(abertas.count ?? 0);
      setDiaFechamento(cfg?.dia_fechamento ?? null);
      // Store variacao for render
      setVariacaoMensal(variacaoMensal);

      // Chart
      const diasMes = eachDayOfInterval({ start: inicioMes, end: hoje });
      const porDia: Record<string, number> = {};
      const porDiaAnt: Record<string, number> = {};
      pags.forEach((p: any) => { const d = format(new Date(p.criado_em), "dd"); porDia[d] = (porDia[d] ?? 0) + Number(p.valor); });
      pagsAnt.forEach((p: any) => { const d = format(new Date(p.criado_em), "dd"); porDiaAnt[d] = (porDiaAnt[d] ?? 0) + Number(p.valor); });
      setChartData(diasMes.map(d => ({ data: format(d, "dd"), atual: porDia[format(d, "dd")] ?? 0, anterior: porDiaAnt[format(d, "dd")] ?? 0 })));
    } catch { /* silent */ }
    finally { setLoadingFin(false); }
  }, []);

  const [variacaoMensal, setVariacaoMensal] = useState<number | undefined>(undefined);

  // Realtime
  useEffect(() => {
    if (!usuario) return;
    const channel = supabase
      .channel("dashboard-realtime")
      .on("postgres_changes", { event: "*", schema: "public", table: "configuracoes_financeiras" }, () => fetchFinanceiro())
      .on("postgres_changes", { event: "*", schema: "public", table: "pagamentos" }, () => fetchFinanceiro())
      .on("postgres_changes", { event: "*", schema: "public", table: "comandas" }, () => fetchFinanceiro())
      .on("postgres_changes", { event: "*", schema: "public", table: "metas_financeiras" }, () => fetchFinanceiro())
      .on("postgres_changes", { event: "*", schema: "public", table: "gastos_fixos" }, () => fetchFinanceiro())
      .on("postgres_changes", { event: "*", schema: "public", table: "gastos_variaveis" }, () => fetchFinanceiro())
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [usuario, fetchFinanceiro]);

  useEffect(() => { if (usuario) fetchFinanceiro(); }, [usuario, fetchFinanceiro]);

  if (loading || loadingFin) {
    return (
      <div className="min-h-screen bg-[#09090b] flex items-center justify-center">
        <div className="h-10 w-10 animate-spin rounded-full border-4 border-lime-400 border-t-transparent" />
      </div>
    );
  }

  if (!usuario) return <Navigate to="/login" replace />;

  const isAdmin = usuario.tipo === "admin";
  const hoje = new Date();
  const inicioMes = startOfMonth(hoje);
  const fimMes = endOfMonth(hoje);
  const diasPassados = differenceInDays(hoje, inicioMes) + 1;
  const totalDias = differenceInDays(fimMes, inicioMes) + 1;
  const projecao = diasPassados > 0 ? (realizado.faturamento / diasPassados) * totalDias : 0;
  const pctMeta = metaMensal ? Math.min((realizado.faturamento / metaMensal.valor_meta) * 100, 100) : null;
  const mesNome = format(hoje, "MMMM", { locale: ptBR });

  const calcFimCiclo = () => {
    if (!diaFechamento) return fimMes;
    const fechamentoEsteMes = new Date(hoje.getFullYear(), hoje.getMonth(), diaFechamento);
    if (hoje <= fechamentoEsteMes) return fechamentoEsteMes;
    return new Date(hoje.getFullYear(), hoje.getMonth() + 1, diaFechamento);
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

          <div className="flex items-center gap-3 rounded-full border border-zinc-800 bg-zinc-900 py-1.5 pl-1.5 pr-4">
            <div className="h-9 w-9 overflow-hidden rounded-full bg-lime-400 flex items-center justify-center text-xs font-bold text-black">
              {usuario.nome.charAt(0)}
            </div>
            <div className="hidden text-left sm:block">
              <p className="text-sm font-bold leading-none text-white">{usuario.nome.split(" ")[0]}</p>
              <p className="text-xs text-zinc-500 capitalize">{usuario.tipo}</p>
            </div>
            <ChevronDown className="h-4 w-4 text-zinc-500" />
          </div>
        </header>

        {/* Greeting */}
        <div className="mb-8">
          <h1 className="text-3xl md:text-5xl font-light text-white">
            Olá, <span className="font-bold text-lime-400">{usuario.nome.split(" ")[0]}</span> 👋
          </h1>
          <p className="mt-2 text-zinc-400 capitalize">{format(hoje, "MMMM 'de' yyyy", { locale: ptBR })} · Resumo financeiro da unidade.</p>
        </div>

        {/* Alert */}
        {isAdmin && alertMsg && (
          <div className="mb-6">
            <AlertBanner type={alertMsg.type} msg={alertMsg.msg} />
          </div>
        )}

        {isAdmin ? (
          <div className="grid grid-cols-1 gap-6 md:grid-cols-12 md:grid-rows-[auto_auto]">

            {/* Hero Card */}
            <div className="md:col-span-4 lg:col-span-3 md:row-span-2">
              <div className="h-full flex flex-col gap-6">
                <HeroCard
                  faturamento={realizado.faturamento}
                  lucro={realizado.lucro}
                  variacaoMensal={variacaoMensal}
                />
                <div className="hidden md:flex flex-1 rounded-[2.5rem] bg-zinc-900/30 border border-zinc-800/50 p-6 flex-col justify-center items-center text-center">
                  <div className="bg-lime-400/10 p-4 rounded-full mb-3">
                    <CreditCard className="w-6 h-6 text-lime-400" />
                  </div>
                  <p className="text-white font-bold">Painel Gerencial</p>
                  <button className="text-lime-400 text-xs mt-1 hover:underline" onClick={() => navigate("/financeiro")}>
                    Acessar completo →
                  </button>
                </div>
              </div>
            </div>

            {/* Chart */}
            <div className="md:col-span-8 lg:col-span-6 min-h-[300px]">
              <ChartCard data={chartData} />
            </div>

            {/* Stats */}
            <div className="md:col-span-12 lg:col-span-3 grid grid-cols-2 lg:grid-cols-1 gap-4">
              <StatBlock
                icon={UtensilsCrossed}
                label="Vendas Totais"
                value={realizado.qtdVendas}
                sub="Pedidos Fechados"
                color="white"
              />
              <StatBlock
                icon={Users}
                label="Ticket Médio"
                value={fmt(realizado.ticketMedio)}
                sub="Por venda"
                color="zinc"
              />
            </div>

            {/* Linha Inferior */}
            <div className="md:col-span-8 lg:col-span-6">
              <div className="grid grid-cols-2 gap-4 h-full">

                {/* Gastos */}
                <div className="rounded-[2.5rem] border border-zinc-800 bg-zinc-900 p-6 flex flex-col justify-between">
                  <div className="flex justify-between items-start">
                    <div className="p-3 bg-indigo-500/10 rounded-2xl">
                      <PieChart className="w-6 h-6 text-indigo-400" />
                    </div>
                    <span className="text-xs font-bold bg-zinc-800 px-2 py-1 rounded-lg text-zinc-400">Mês</span>
                  </div>
                  <div>
                    <p className="text-2xl font-bold text-white">{fmtShort(gastos.fixos + gastos.variaveis)}</p>
                    <p className="text-xs text-zinc-500 mt-1">Gastos Totais (Fixos + Var)</p>
                  </div>
                  <div className="w-full bg-zinc-800 h-1.5 rounded-full mt-4 overflow-hidden">
                    <div className="bg-indigo-400 h-full rounded-full" style={{ width: "100%" }} />
                  </div>
                </div>

                {/* Comandas Abertas */}
                <div className="rounded-[2.5rem] border border-zinc-800 bg-zinc-900 p-6 flex flex-col justify-between">
                  <div className="flex justify-between items-start">
                    <div className="p-3 bg-pink-500/10 rounded-2xl">
                      <ChefHat className="w-6 h-6 text-pink-400" />
                    </div>
                    <span className="text-xs font-bold bg-zinc-800 px-2 py-1 rounded-lg text-zinc-400">Agora</span>
                  </div>
                  <div>
                    <p className="text-2xl font-bold text-white">{comandasAbertas}</p>
                    <p className="text-xs text-zinc-500 mt-1">Comandas Abertas</p>
                  </div>
                  <div className="flex items-center gap-2 mt-4">
                    {comandasAbertas > 0 && <div className="h-2 w-2 rounded-full bg-green-500 animate-pulse" />}
                    <p className="text-xs text-zinc-500">{diasRestantes} dias restantes no ciclo</p>
                  </div>
                </div>
              </div>
            </div>

            {/* Meta */}
            <div className="md:col-span-4 lg:col-span-3">
              {metaMensal ? (
                <MetaCard meta={metaMensal.valor_meta} atual={realizado.faturamento} navigate={navigate} />
              ) : (
                <div className="flex flex-col items-center justify-center h-full rounded-[2.5rem] border border-dashed border-zinc-800 bg-zinc-900/30 p-6 text-center">
                  <AlertTriangle className="mb-2 h-8 w-8 text-zinc-600" />
                  <p className="text-sm text-zinc-500">Sem meta definida</p>
                  <button className="mt-2 text-xs font-bold text-lime-400 hover:underline" onClick={() => navigate("/metas")}>
                    Configurar →
                  </button>
                </div>
              )}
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
