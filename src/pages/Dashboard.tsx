import { useState, useEffect, useCallback, useRef } from "react";
import { useAuth } from "@/hooks/useAuth";
import { useUnidades } from "@/hooks/useUnidades";
import { Navigate, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import {
  Target, TrendingUp, TrendingDown,
  DollarSign, BarChart3, Flame, AlertTriangle,
  CheckCircle2, ArrowUpRight, ArrowDownRight, Zap,
  ShoppingBag, Clock, ChefHat,
} from "lucide-react";
import {
  AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid,
} from "recharts";
import {
  format, startOfMonth, endOfMonth, differenceInDays, eachDayOfInterval,
} from "date-fns";
import { ptBR } from "date-fns/locale";

// ── helpers ──────────────────────────────────────────────────────────────
function fmt(val: number) {
  return `R$ ${Number(val).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}
function fmtShort(val: number) {
  if (val >= 1_000_000) return `R$ ${(val / 1_000_000).toFixed(1)}M`;
  if (val >= 1_000) return `R$ ${(val / 1000).toFixed(1)}k`;
  return `R$ ${val.toFixed(0)}`;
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

// ── KPI Card ──────────────────────────────────────────────────────────────
function KpiCard({
  icon: Icon, label, value, sub, trend, accent = "primary", delay = 0, isMonetary = true,
}: {
  icon: React.ElementType; label: string; value: number; sub?: string;
  trend?: number; accent?: "primary" | "success" | "warning" | "destructive";
  delay?: number; isMonetary?: boolean;
}) {
  const animated = useCountUp(value, 1000);
  const accentMap = {
    primary:     { card: "from-primary/10 to-primary/5 border-primary/20", icon: "bg-primary/15 text-primary", val: "text-foreground" },
    success:     { card: "from-success/10 to-success/5 border-success/20", icon: "bg-success/15 text-success", val: "text-success" },
    warning:     { card: "from-warning/10 to-warning/5 border-warning/20", icon: "bg-warning/15 text-warning", val: "text-warning" },
    destructive: { card: "from-destructive/10 to-destructive/5 border-destructive/20", icon: "bg-destructive/15 text-destructive", val: "text-destructive" },
  }[accent];
  const trendPos = (trend ?? 0) >= 0;
  const display = isMonetary ? fmt(animated) : animated.toFixed(0);
  return (
    <div
      className={`relative rounded-xl border bg-gradient-to-br p-4 transition-all duration-300 hover:shadow-premium-lg hover:-translate-y-0.5 animate-fade-in ${accentMap.card}`}
      style={{ animationDelay: `${delay}ms` }}
    >
      <div className="flex items-start justify-between mb-3">
        <div className={`p-2 rounded-xl ${accentMap.icon}`}><Icon className="h-4 w-4" /></div>
        {trend !== undefined && (
          <div className={`flex items-center gap-0.5 text-xs font-semibold px-2 py-1 rounded-full ${trendPos ? "bg-success/10 text-success" : "bg-destructive/10 text-destructive"}`}>
            {trendPos ? <ArrowUpRight className="h-3 w-3" /> : <ArrowDownRight className="h-3 w-3" />}
            {fmtPct(Math.abs(trend ?? 0))}
          </div>
        )}
      </div>
      <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-1">{label}</p>
      <p className={`text-2xl font-bold tabular-nums tracking-tight leading-none mb-1.5 ${accentMap.val}`}>{display}</p>
      {sub && <p className="text-xs text-muted-foreground">{sub}</p>}
    </div>
  );
}

// ── Progress bar ──────────────────────────────────────────────────────────
function MetaProgress({ label, atual, meta, color }: { label: string; atual: number; meta: number; color: string }) {
  const pct = meta > 0 ? Math.min((atual / meta) * 100, 100) : 0;
  return (
    <div className="space-y-1.5">
      <div className="flex justify-between text-xs">
        <span className="text-muted-foreground font-medium">{label}</span>
        <span className="font-bold tabular-nums" style={{ color }}>{fmtPct(pct)}</span>
      </div>
      <div className="h-1.5 w-full rounded-full bg-secondary overflow-hidden">
        <div className="h-full rounded-full transition-all duration-1000 ease-out" style={{ width: `${pct}%`, background: color }} />
      </div>
      <div className="flex justify-between text-xs text-muted-foreground">
        <span>{fmt(atual)}</span>
        <span>{fmt(meta)}</span>
      </div>
    </div>
  );
}

// ── Custom Tooltip ────────────────────────────────────────────────────────
const CustomTooltip = ({ active, payload, label }: any) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-card border border-border rounded-xl px-3 py-2 shadow-premium-lg text-xs">
      <p className="text-muted-foreground mb-1">{label}</p>
      {payload.map((e: any, i: number) => (
        <p key={i} className="font-semibold" style={{ color: e.color }}>{e.name}: {fmt(e.value)}</p>
      ))}
    </div>
  );
};

// ── Alert banner ──────────────────────────────────────────────────────────
function AlertCard({ type, msg }: { type: "success" | "warning" | "danger" | "info"; msg: string }) {
  const config = {
    success: { icon: CheckCircle2, color: "text-success", bg: "bg-success/10 border-success/20" },
    warning: { icon: Flame, color: "text-warning", bg: "bg-warning/10 border-warning/20" },
    danger:  { icon: TrendingDown, color: "text-destructive", bg: "bg-destructive/10 border-destructive/20" },
    info:    { icon: Zap, color: "text-primary", bg: "bg-primary/10 border-primary/20" },
  }[type];
  const Icon = config.icon;
  return (
    <div className={`flex items-start gap-3 p-3 rounded-xl border ${config.bg}`}>
      <Icon className={`h-4 w-4 shrink-0 mt-0.5 ${config.color}`} />
      <p className="text-xs text-foreground leading-relaxed">{msg}</p>
    </div>
  );
}

// ── Quick stat ────────────────────────────────────────────────────────────
function QuickStat({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="text-center py-2">
      <p className="text-lg font-bold tabular-nums text-foreground">{value}</p>
      <p className="text-xs text-muted-foreground">{label}</p>
      {sub && <p className="text-xs text-primary font-medium">{sub}</p>}
    </div>
  );
}

// ── Main ──────────────────────────────────────────────────────────────────
export default function Dashboard() {
  const { usuario, loading } = useAuth();
  const { isGrupo } = useUnidades();
  const navigate = useNavigate();

  const [realizado, setRealizado] = useState({ faturamento: 0, lucro: 0, ticketMedio: 0, qtdVendas: 0 });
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
      const totalFixos = (fixosRes.data ?? []).reduce((s: number, g: any) => s + Number(g.valor), 0);
      const totalVar = (variaveisRes.data ?? []).reduce((s: number, g: any) => s + Number(g.valor), 0);
      const cfg = configRes.data as any;
      let imposto = 0;
      if (cfg?.tipo_imposto === "percentual") imposto = (faturamento * Number(cfg.percentual_imposto ?? 0)) / 100;
      else if (cfg?.tipo_imposto === "fixo") imposto = Number(cfg.valor_das ?? 0);
      const lucro = faturamento - imposto - totalFixos - totalVar;
      const qtdVendas = (comandasRes.data ?? []).length;
      const ticketMedio = qtdVendas > 0 ? faturamento / qtdVendas : 0;

      setRealizado({ faturamento, lucro, ticketMedio, qtdVendas });
      setMetaMensal(metaRes.data ? { valor_meta: Number((metaRes.data as any).valor_meta) } : null);
      setComandasAbertas(abertas.count ?? 0);
      setDiaFechamento((cfg as any)?.dia_fechamento ?? null);

      // Chart day-by-day
      const diasMes = eachDayOfInterval({ start: inicioMes, end: hoje });
      const porDia: Record<string, number> = {};
      const porDiaAnt: Record<string, number> = {};
      pags.forEach((p: any) => { const d = format(new Date(p.criado_em), "dd"); porDia[d] = (porDia[d] ?? 0) + Number(p.valor); });
      pagsAnt.forEach((p: any) => { const d = format(new Date(p.criado_em), "dd"); porDiaAnt[d] = (porDiaAnt[d] ?? 0) + Number(p.valor); });
      setChartData(diasMes.map(d => ({ data: format(d, "dd/MM"), atual: porDia[format(d, "dd")] ?? 0, anterior: porDiaAnt[format(d, "dd")] ?? 0 })));
    } catch { /* silent */ }
    finally { setLoadingFin(false); }
  }, []);

  // Realtime: re-fetch when financial configs, payments, comandas or goals change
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

  if (loading) {
    return (
      <div className="min-h-full flex items-center justify-center">
        <div className="space-y-3 text-center">
          <div className="h-8 w-8 rounded-full border-2 border-primary border-t-transparent animate-spin mx-auto" />
          <p className="text-sm text-muted-foreground">Carregando...</p>
        </div>
      </div>
    );
  }

  if (!usuario) return <Navigate to="/login" replace />;

  const isAdmin = usuario.tipo === "admin";
  const hoje = new Date();
  const inicioMes = startOfMonth(hoje);
  const fimMes = endOfMonth(hoje);

  // Calculate cycle end based on dia_fechamento config
  const calcFimCiclo = () => {
    if (!diaFechamento) return fimMes;
    const ano = hoje.getFullYear();
    const mes = hoje.getMonth();
    // If today is before or on the closing day, end is this month's closing day
    // Otherwise, end is next month's closing day
    const fechamentoEsteMes = new Date(ano, mes, diaFechamento);
    if (hoje <= fechamentoEsteMes) return fechamentoEsteMes;
    return new Date(ano, mes + 1, diaFechamento);
  };
  const fimCiclo = calcFimCiclo();

  const diasPassados = differenceInDays(hoje, inicioMes) + 1;
  const totalDias = differenceInDays(fimMes, inicioMes) + 1;
  const projecao = diasPassados > 0 ? (realizado.faturamento / diasPassados) * totalDias : 0;
  const pctMeta = metaMensal ? Math.min((realizado.faturamento / metaMensal.valor_meta) * 100, 100) : null;
  const diasRestantes = differenceInDays(fimCiclo, hoje);
  const mesNome = format(hoje, "MMMM 'de' yyyy", { locale: ptBR });

  const alertMsg = (() => {
    if (!metaMensal) return null;
    if (pctMeta! >= 100) return { type: "success" as const, msg: "🎉 Meta atingida! Você superou o objetivo deste mês. Continue assim!" };
    if (projecao >= metaMensal.valor_meta) return { type: "warning" as const, msg: `🔥 Ritmo excelente! A projeção de ${fmt(projecao)} indica que você vai superar a meta.` };
    if (pctMeta! >= 70) return { type: "danger" as const, msg: `⚠️ A projeção atual (${fmt(projecao)}) está abaixo da meta. Faltam ${fmt(metaMensal.valor_meta - projecao)}.` };
    return { type: "danger" as const, msg: `🧯 Você está abaixo da meta. Projeção: ${fmt(projecao)} de ${fmt(metaMensal.valor_meta)}.` };
  })();

  return (
    <div className="max-w-5xl mx-auto px-4 pb-10 pt-6 space-y-6">

      {/* ── Welcome ── */}
      <div>
        <h1 className="text-xl font-bold text-foreground">Bom dia, {usuario.nome.split(" ")[0]} 👋</h1>
        <p className="text-sm text-muted-foreground capitalize">{mesNome} · Dia {diasPassados} de {totalDias}</p>
      </div>

      {/* ── KPI Cards (admin only) ── */}
      {isAdmin && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <KpiCard icon={TrendingUp} label="Faturamento" value={realizado.faturamento} sub={`Dia ${diasPassados}/${totalDias}`} accent="primary" delay={0} />
          <KpiCard icon={Target} label="Meta do Mês" value={metaMensal?.valor_meta ?? 0} sub={metaMensal ? "Faturamento bruto" : "Sem meta"} accent="warning" delay={80} />
          <KpiCard icon={BarChart3} label="Projeção Final" value={projecao} sub="Estimativa do mês" accent={metaMensal && projecao >= metaMensal.valor_meta ? "success" : "primary"} delay={160} />
          <KpiCard icon={DollarSign} label="Lucro Líquido" value={realizado.lucro} sub="Após impostos e gastos" accent={realizado.lucro >= 0 ? "success" : "destructive"} delay={240} />
        </div>
      )}

      {/* ── Alert ── */}
      {isAdmin && alertMsg && (
        <div className="animate-fade-in">
          <AlertCard type={alertMsg.type} msg={alertMsg.msg} />
        </div>
      )}

      {/* ── Meta progress + quick stats ── */}
      {isAdmin && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Meta */}
          <div className="bg-card border border-border rounded-xl p-4 space-y-4 animate-fade-in" style={{ animationDelay: "300ms" }}>
            <div className="flex items-center justify-between">
              <p className="text-sm font-semibold text-foreground">Progresso da Meta</p>
              <button className="text-xs text-primary font-medium hover:underline" onClick={() => navigate("/metas")}>
                Ver metas →
              </button>
            </div>
            {metaMensal ? (
              <MetaProgress
                label="Faturamento bruto"
                atual={realizado.faturamento}
                meta={metaMensal.valor_meta}
                color={pctMeta! >= 100 ? "hsl(142,71%,45%)" : pctMeta! >= 70 ? "hsl(243,75%,59%)" : "hsl(38,92%,50%)"}
              />
            ) : (
              <div className="flex items-center gap-2 py-4 text-sm text-muted-foreground">
                <AlertTriangle className="h-4 w-4 text-warning" />
                <span>Nenhuma meta definida para este mês.</span>
                <button className="text-primary font-medium hover:underline" onClick={() => navigate("/metas")}>Criar →</button>
              </div>
            )}
            <div className="grid grid-cols-3 divide-x divide-border border-t border-border pt-3">
              <QuickStat label="Vendas" value={String(realizado.qtdVendas)} />
              <QuickStat label="Ticket médio" value={fmt(realizado.ticketMedio)} />
              <QuickStat label="da meta" value={pctMeta !== null ? fmtPct(pctMeta) : "—"} />
            </div>
          </div>

          {/* Situação do dia */}
          <div className="bg-card border border-border rounded-xl p-4 space-y-3 animate-fade-in" style={{ animationDelay: "350ms" }}>
            <p className="text-sm font-semibold text-foreground">Situação Atual</p>
            <div className="space-y-2.5">
              <div className="flex items-center justify-between py-2.5 border-b border-border/60">
                <div className="flex items-center gap-2.5 text-sm">
                  <div className="p-1.5 rounded-lg bg-primary/10"><BarChart3 className="h-3.5 w-3.5 text-primary" /></div>
                  <span className="text-muted-foreground">Média diária</span>
                </div>
                <span className="text-sm font-semibold text-foreground tabular-nums">{fmtShort(diasPassados > 0 ? realizado.faturamento / diasPassados : 0)}</span>
              </div>
              <div className="flex items-center justify-between py-2.5 border-b border-border/60">
                <div className="flex items-center gap-2.5 text-sm">
                  <div className="p-1.5 rounded-lg bg-warning/10"><Clock className="h-3.5 w-3.5 text-warning" /></div>
                  <span className="text-muted-foreground">Dias restantes</span>
                </div>
                <span className="text-sm font-semibold text-foreground tabular-nums">{diasRestantes} dias</span>
              </div>
              <div className="flex items-center justify-between py-2.5 border-b border-border/60">
                <div className="flex items-center gap-2.5 text-sm">
                  <div className="p-1.5 rounded-lg bg-success/10"><TrendingUp className="h-3.5 w-3.5 text-success" /></div>
                  <span className="text-muted-foreground">Projeção do mês</span>
                </div>
                <span className="text-sm font-semibold text-foreground tabular-nums">{fmtShort(projecao)}</span>
              </div>
              <div className="flex items-center justify-between py-2.5">
                <div className="flex items-center gap-2.5 text-sm">
                  <div className="p-1.5 rounded-lg bg-muted"><ShoppingBag className="h-3.5 w-3.5 text-muted-foreground" /></div>
                  <span className="text-muted-foreground">Comandas abertas</span>
                </div>
                <span className={`text-sm font-semibold tabular-nums ${comandasAbertas > 0 ? "text-warning" : "text-muted-foreground"}`}>{comandasAbertas}</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── Operational quick info (non-admin) ── */}
      {!isAdmin && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="bg-card border border-border rounded-xl p-4 flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-warning/10"><ShoppingBag className="h-5 w-5 text-warning" /></div>
            <div>
              <p className="text-2xl font-bold text-foreground tabular-nums">{comandasAbertas}</p>
              <p className="text-sm text-muted-foreground">Comandas abertas</p>
            </div>
          </div>
          <div className="bg-card border border-border rounded-xl p-4 flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-primary/10"><ChefHat className="h-5 w-5 text-primary" /></div>
            <div>
              <p className="text-sm font-semibold text-foreground">Use o menu</p>
              <p className="text-xs text-muted-foreground">para navegar entre os módulos</p>
            </div>
          </div>
        </div>
      )}

      {/* ── Chart ── */}
      {isAdmin && chartData.length > 0 && (
        <div className="bg-card border border-border rounded-xl p-4 animate-fade-in" style={{ animationDelay: "400ms" }}>
          <div className="flex items-center justify-between mb-4">
            <div>
              <p className="text-sm font-semibold text-foreground">Faturamento Diário</p>
              <p className="text-xs text-muted-foreground capitalize">{format(inicioMes, "MMMM", { locale: ptBR })} vs. mês anterior</p>
            </div>
            <div className="flex items-center gap-3 text-xs text-muted-foreground">
              <span className="flex items-center gap-1.5"><span className="inline-block w-3 h-0.5 rounded bg-primary" /> Atual</span>
              <span className="flex items-center gap-1.5"><span className="inline-block w-3 h-0.5 rounded bg-muted-foreground opacity-50" /> Anterior</span>
            </div>
          </div>
          <ResponsiveContainer width="100%" height={180}>
            <AreaChart data={chartData} margin={{ top: 4, right: 4, left: 0, bottom: 0 }}>
              <defs>
                <linearGradient id="gradAtual" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="hsl(243,75%,59%)" stopOpacity={0.25} />
                  <stop offset="100%" stopColor="hsl(243,75%,59%)" stopOpacity={0} />
                </linearGradient>
                <linearGradient id="gradAnterior" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="hsl(215,20%,57%)" stopOpacity={0.15} />
                  <stop offset="100%" stopColor="hsl(215,20%,57%)" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" strokeOpacity={0.5} />
              <XAxis dataKey="data" tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }} axisLine={false} tickLine={false} interval="preserveStartEnd" />
              <YAxis tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }} axisLine={false} tickLine={false} tickFormatter={fmtShort} width={52} />
              <Tooltip content={<CustomTooltip />} />
              <Area type="monotone" dataKey="anterior" name="Mês anterior" stroke="hsl(215,20%,57%)" strokeWidth={1.5} strokeDasharray="4 4" fill="url(#gradAnterior)" dot={false} />
              <Area type="monotone" dataKey="atual" name="Mês atual" stroke="hsl(243,75%,59%)" strokeWidth={2} fill="url(#gradAtual)" dot={false} activeDot={{ r: 4, strokeWidth: 2, stroke: "hsl(var(--background))" }} />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}
