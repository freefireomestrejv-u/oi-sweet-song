import { useState, useEffect, useCallback, useRef } from "react";
import { useAuth } from "@/hooks/useAuth";
import { useUnidades } from "@/hooks/useUnidades";
import { Navigate, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  BookOpen, ClipboardList, LogOut, Settings, Wallet,
  BarChart3, Package, Boxes, FlaskConical, ChevronRight,
  ConciergeBell, ChefHat, LayoutDashboard, Receipt,
  Building2, Globe, Target, TrendingUp, TrendingDown,
  DollarSign, ShoppingBag, Sun, Moon, Flame, AlertTriangle,
  CheckCircle2, ArrowUpRight, ArrowDownRight, Zap,
} from "lucide-react";
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from "recharts";
import {
  format,
  startOfMonth,
  endOfMonth,
  differenceInDays,
  eachDayOfInterval,
} from "date-fns";
import { ptBR } from "date-fns/locale";
import { toast } from "sonner";

// ── helpers ────────────────────────────────────────────────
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

// ── Animated counter ──────────────────────────────────────
function useCountUp(target: number, duration = 1200) {
  const [current, setCurrent] = useState(0);
  const rafRef = useRef<number>();
  useEffect(() => {
    const start = performance.now();
    function tick(now: number) {
      const elapsed = now - start;
      const progress = Math.min(elapsed / duration, 1);
      // easeOutExpo
      const ease = progress === 1 ? 1 : 1 - Math.pow(2, -10 * progress);
      setCurrent(target * ease);
      if (progress < 1) rafRef.current = requestAnimationFrame(tick);
    }
    rafRef.current = requestAnimationFrame(tick);
    return () => { if (rafRef.current) cancelAnimationFrame(rafRef.current); };
  }, [target, duration]);
  return current;
}

// ── KPI Card ──────────────────────────────────────────────
function KpiCard({
  icon: Icon,
  label,
  value,
  prefix = "R$",
  isMonetary = true,
  sub,
  trend,
  trendLabel,
  accent,
  delay = 0,
}: {
  icon: React.ElementType;
  label: string;
  value: number;
  prefix?: string;
  isMonetary?: boolean;
  sub?: string;
  trend?: number;
  trendLabel?: string;
  accent?: "primary" | "success" | "warning" | "destructive";
  delay?: number;
}) {
  const animated = useCountUp(value, 1000);

  const accentColors = {
    primary: "from-primary/10 to-primary/5 border-primary/20",
    success: "from-success/10 to-success/5 border-success/20",
    warning: "from-warning/10 to-warning/5 border-warning/20",
    destructive: "from-destructive/10 to-destructive/5 border-destructive/20",
  };

  const iconColors = {
    primary: "bg-primary/15 text-primary",
    success: "bg-success/15 text-success",
    warning: "bg-warning/15 text-warning",
    destructive: "bg-destructive/15 text-destructive",
  };

  const valueColors = {
    primary: "text-foreground",
    success: "text-success",
    warning: "text-warning",
    destructive: "text-destructive",
  };

  const a = accent ?? "primary";
  const trendPositive = (trend ?? 0) >= 0;

  const displayValue = isMonetary
    ? fmt(animated)
    : animated.toFixed(0);

  return (
    <div
      className={`relative rounded-xl border bg-gradient-to-br p-5 transition-all duration-300 hover:shadow-premium-lg hover:-translate-y-0.5 cursor-default animate-fade-in ${accentColors[a]}`}
      style={{ animationDelay: `${delay}ms` }}
    >
      <div className="flex items-start justify-between mb-4">
        <div className={`p-2.5 rounded-xl ${iconColors[a]}`}>
          <Icon className="h-4 w-4" />
        </div>
        {trend !== undefined && (
          <div className={`flex items-center gap-0.5 text-xs font-semibold px-2 py-1 rounded-full ${trendPositive ? "bg-success/10 text-success" : "bg-destructive/10 text-destructive"}`}>
            {trendPositive ? <ArrowUpRight className="h-3 w-3" /> : <ArrowDownRight className="h-3 w-3" />}
            {fmtPct(Math.abs(trend ?? 0))}
          </div>
        )}
      </div>
      <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-1">{label}</p>
      <p className={`text-3xl font-bold tabular-nums tracking-tight leading-none mb-2 ${valueColors[a]}`}>
        {displayValue}
      </p>
      {(sub || trendLabel) && (
        <p className="text-xs text-muted-foreground">{trendLabel ?? sub}</p>
      )}
    </div>
  );
}

// ── Progress bar ──────────────────────────────────────────
function MetaProgress({ label, atual, meta, color }: { label: string; atual: number; meta: number; color: string }) {
  const pct = meta > 0 ? Math.min((atual / meta) * 100, 100) : 0;
  return (
    <div className="space-y-1.5">
      <div className="flex justify-between text-xs">
        <span className="text-muted-foreground font-medium">{label}</span>
        <span className="font-bold tabular-nums" style={{ color }}>{fmtPct(pct)}</span>
      </div>
      <div className="h-1.5 w-full rounded-full bg-secondary overflow-hidden">
        <div
          className="h-full rounded-full transition-all duration-1000 ease-out"
          style={{ width: `${pct}%`, background: color }}
        />
      </div>
      <div className="flex justify-between text-xs text-muted-foreground">
        <span>{fmt(atual)}</span>
        <span>{fmt(meta)}</span>
      </div>
    </div>
  );
}

// ── Custom tooltip ────────────────────────────────────────
const CustomTooltip = ({ active, payload, label }: any) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-card border border-border rounded-xl px-3 py-2 shadow-premium-lg text-xs">
      <p className="text-muted-foreground mb-1">{label}</p>
      {payload.map((entry: any, i: number) => (
        <p key={i} className="font-semibold" style={{ color: entry.color }}>
          {entry.name}: {fmt(entry.value)}
        </p>
      ))}
    </div>
  );
};

// ── Nav item ──────────────────────────────────────────────
function NavItem({
  icon: Icon,
  label,
  description,
  onClick,
  badge,
  highlight,
}: {
  icon: React.ElementType;
  label: string;
  description: string;
  onClick: () => void;
  badge?: string;
  highlight?: boolean;
}) {
  return (
    <button
      onClick={onClick}
      className={`w-full flex items-center gap-3.5 px-4 py-3.5 rounded-xl border transition-all duration-200 text-left group hover:-translate-y-0.5 hover:shadow-premium
        ${highlight
          ? "bg-primary/5 border-primary/20 hover:bg-primary/10 dark:glow-primary"
          : "bg-card border-border hover:bg-muted/50"
        }`}
    >
      <div className={`p-2 rounded-lg shrink-0 transition-colors ${highlight ? "bg-primary/10 text-primary" : "bg-muted text-muted-foreground group-hover:text-primary group-hover:bg-primary/10"}`}>
        <Icon className="h-4 w-4" />
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <span className="text-sm font-semibold text-foreground">{label}</span>
          {badge && <Badge variant="secondary" className="text-xs px-1.5 py-0 h-4">{badge}</Badge>}
        </div>
        <p className="text-xs text-muted-foreground truncate">{description}</p>
      </div>
      <ChevronRight className="h-4 w-4 text-muted-foreground group-hover:text-primary group-hover:translate-x-0.5 transition-all shrink-0" />
    </button>
  );
}

// ── Alerta banner ─────────────────────────────────────────
function AlertCard({ type, msg }: { type: "success" | "warning" | "danger" | "info"; msg: string }) {
  const config = {
    success: { icon: CheckCircle2, color: "text-success", bg: "bg-success/10 border-success/20" },
    warning: { icon: Flame, color: "text-warning", bg: "bg-warning/10 border-warning/20" },
    danger: { icon: TrendingDown, color: "text-destructive", bg: "bg-destructive/10 border-destructive/20" },
    info: { icon: Zap, color: "text-primary", bg: "bg-primary/10 border-primary/20" },
  }[type];
  const Icon = config.icon;
  return (
    <div className={`flex items-start gap-3 p-3 rounded-xl border ${config.bg}`}>
      <Icon className={`h-4 w-4 shrink-0 mt-0.5 ${config.color}`} />
      <p className="text-xs text-foreground leading-relaxed">{msg}</p>
    </div>
  );
}

// ── Main component ─────────────────────────────────────────
export default function Dashboard() {
  const { usuario, loading, signOut } = useAuth();
  const { unidades, unidadeAtiva, isGrupo } = useUnidades();
  const navigate = useNavigate();
  const [producaoOpen, setProducaoOpen] = useState(false);
  const [darkMode, setDarkMode] = useState(() => {
    if (typeof window !== "undefined") {
      return document.documentElement.classList.contains("dark") ||
        window.matchMedia("(prefers-color-scheme: dark)").matches;
    }
    return false;
  });

  // Financial data
  const [realizado, setRealizado] = useState({ faturamento: 0, lucro: 0, ticketMedio: 0, qtdVendas: 0 });
  const [chartData, setChartData] = useState<{ data: string; atual: number; anterior: number }[]>([]);
  const [metaMensal, setMetaMensal] = useState<{ valor_meta: number } | null>(null);
  const [loadingFin, setLoadingFin] = useState(true);

  // Dark mode toggle
  useEffect(() => {
    if (darkMode) {
      document.documentElement.classList.add("dark");
    } else {
      document.documentElement.classList.remove("dark");
    }
  }, [darkMode]);

  // Fetch financial data
  const fetchFinanceiro = useCallback(async () => {
    try {
      const hoje = new Date();
      const inicioMes = startOfMonth(hoje);
      const fimMes = endOfMonth(hoje);
      const inicioMesAnt = startOfMonth(new Date(hoje.getFullYear(), hoje.getMonth() - 1, 1));
      const fimMesAnt = endOfMonth(new Date(hoje.getFullYear(), hoje.getMonth() - 1, 1));

      const [pagRes, pagAntRes, metaRes, fixosRes, variaveisRes, configRes, comandasRes] = await Promise.all([
        supabase.from("pagamentos").select("valor, criado_em").gte("criado_em", inicioMes.toISOString()).lte("criado_em", fimMes.toISOString()),
        supabase.from("pagamentos").select("valor, criado_em").gte("criado_em", inicioMesAnt.toISOString()).lte("criado_em", fimMesAnt.toISOString()),
        supabase.from("metas_financeiras" as any).select("valor_meta").eq("tipo", "faturamento_bruto").eq("periodo", "mensal").eq("ativo", true).limit(1).maybeSingle(),
        supabase.from("gastos_fixos").select("valor").eq("ativo", true),
        supabase.from("gastos_variaveis").select("valor, data_referencia").gte("data_referencia", format(inicioMes, "yyyy-MM-dd")).lte("data_referencia", format(fimMes, "yyyy-MM-dd")),
        supabase.from("configuracoes_financeiras").select("tipo_imposto, percentual_imposto, valor_das").limit(1).maybeSingle(),
        supabase.from("comandas").select("valor_total, created_at").gte("created_at", inicioMes.toISOString()).lte("created_at", fimMes.toISOString()).eq("status", "fechada"),
      ]);

      const pags = pagRes.data ?? [];
      const pagsAnt = pagAntRes.data ?? [];

      const faturamento = pags.reduce((s: number, p: any) => s + Number(p.valor), 0);
      const faturamentoAnt = pagsAnt.reduce((s: number, p: any) => s + Number(p.valor), 0);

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

      // Chart: day-by-day
      const diasMes = eachDayOfInterval({ start: inicioMes, end: hoje });
      const porDia: Record<string, number> = {};
      const porDiaAnt: Record<string, number> = {};
      pags.forEach((p: any) => {
        const dia = format(new Date(p.criado_em), "dd");
        porDia[dia] = (porDia[dia] ?? 0) + Number(p.valor);
      });
      pagsAnt.forEach((p: any) => {
        const dia = format(new Date(p.criado_em), "dd");
        porDiaAnt[dia] = (porDiaAnt[dia] ?? 0) + Number(p.valor);
      });
      setChartData(
        diasMes.map(d => ({
          data: format(d, "dd/MM"),
          atual: porDia[format(d, "dd")] ?? 0,
          anterior: porDiaAnt[format(d, "dd")] ?? 0,
        }))
      );
    } catch {
      // silent
    } finally {
      setLoadingFin(false);
    }
  }, []);

  useEffect(() => { if (usuario) fetchFinanceiro(); }, [usuario, fetchFinanceiro]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="space-y-3 text-center">
          <div className="h-8 w-8 rounded-full border-2 border-primary border-t-transparent animate-spin mx-auto" />
          <p className="text-sm text-muted-foreground">Carregando...</p>
        </div>
      </div>
    );
  }

  if (!usuario) return <Navigate to="/login" replace />;

  const isAdmin = usuario.tipo === "admin";
  const isBalconista = usuario.tipo === "balconista";

  const hoje = new Date();
  const inicioMes = startOfMonth(hoje);
  const fimMes = endOfMonth(hoje);
  const diasPassados = differenceInDays(hoje, inicioMes) + 1;
  const totalDias = differenceInDays(fimMes, inicioMes) + 1;
  const projecao = diasPassados > 0 ? (realizado.faturamento / diasPassados) * totalDias : 0;
  const pctMeta = metaMensal ? Math.min((realizado.faturamento / metaMensal.valor_meta) * 100, 100) : null;

  // Alert
  const alertMsg = (() => {
    if (!metaMensal) return null;
    if (pctMeta! >= 100) return { type: "success" as const, msg: "🎉 Meta atingida! Você superou o objetivo deste mês. Continue assim!" };
    if (projecao >= metaMensal.valor_meta) return { type: "warning" as const, msg: `🔥 Ritmo excelente! A projeção de ${fmt(projecao)} indica que você vai superar a meta.` };
    if (pctMeta! >= 70) return { type: "danger" as const, msg: `⚠️ A projeção atual (${fmt(projecao)}) está abaixo da meta. Faltam ${fmt(metaMensal.valor_meta - projecao)}.` };
    return { type: "danger" as const, msg: `🧯 Você está abaixo da meta. Projeção: ${fmt(projecao)} de ${fmt(metaMensal.valor_meta)}.` };
  })();

  const mesNome = format(hoje, "MMMM 'de' yyyy", { locale: ptBR });
  const primeiroNome = usuario.nome.split(" ")[0];

  return (
    <div className="min-h-screen bg-background">
      {/* ── Header ── */}
      <header className="sticky top-0 z-20 border-b border-border/60 bg-background/80 backdrop-blur-xl px-4 py-3">
        <div className="max-w-2xl mx-auto flex items-center justify-between gap-3">
          {/* Greeting */}
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-base font-bold text-foreground leading-none">Olá, {primeiroNome} 👋</h1>
              {isGrupo && unidadeAtiva && (
                <Badge variant="outline" className="text-xs">{unidadeAtiva.nome}</Badge>
              )}
            </div>
            <p className="text-xs text-muted-foreground mt-0.5 capitalize">{mesNome}</p>
          </div>

          {/* Actions */}
          <div className="flex items-center gap-2">
            {isGrupo && (
              <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => navigate("/selecionar-unidade")}>
                <Building2 className="h-4 w-4" />
              </Button>
            )}
            {/* Dark/Light toggle */}
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8"
              onClick={() => setDarkMode(d => !d)}
            >
              {darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </Button>
            {/* Avatar */}
            <button
              onClick={signOut}
              className="h-8 w-8 rounded-full bg-primary/10 text-primary text-xs font-bold flex items-center justify-center hover:bg-primary/20 transition-colors"
              title="Sair"
            >
              {usuario.nome.charAt(0).toUpperCase()}
            </button>
          </div>
        </div>
      </header>

      <div className="max-w-2xl mx-auto px-4 pb-10 space-y-6 pt-5">

        {/* ── KPI Cards ── */}
        {isAdmin && (
          <div className="grid grid-cols-2 gap-3">
            <KpiCard
              icon={TrendingUp}
              label="Faturamento"
              value={realizado.faturamento}
              sub={`Dia ${diasPassados}/${totalDias}`}
              accent="primary"
              delay={0}
            />
            {metaMensal ? (
              <KpiCard
                icon={Target}
                label="Meta do Mês"
                value={metaMensal.valor_meta}
                sub="Faturamento bruto"
                accent="warning"
                delay={80}
              />
            ) : (
              <KpiCard
                icon={Target}
                label="Meta do Mês"
                value={0}
                sub="Sem meta definida"
                accent="warning"
                delay={80}
              />
            )}
            <KpiCard
              icon={BarChart3}
              label="Projeção Final"
              value={projecao}
              sub="Estimativa do mês"
              accent={metaMensal && projecao >= metaMensal.valor_meta ? "success" : "primary"}
              delay={160}
            />
            <KpiCard
              icon={DollarSign}
              label="Lucro Líquido"
              value={realizado.lucro}
              sub="Após imposto e gastos"
              accent={realizado.lucro >= 0 ? "success" : "destructive"}
              delay={240}
            />
          </div>
        )}

        {/* ── Alert banner ── */}
        {isAdmin && alertMsg && (
          <div className="animate-fade-in">
            <AlertCard type={alertMsg.type} msg={alertMsg.msg} />
          </div>
        )}

        {/* ── Meta progress ── */}
        {isAdmin && metaMensal && (
          <div className="bg-card border border-border rounded-xl p-4 animate-fade-in space-y-3" style={{ animationDelay: "300ms" }}>
            <div className="flex items-center justify-between">
              <p className="text-sm font-semibold text-foreground">Progresso da Meta</p>
              <button
                className="text-xs text-primary font-medium hover:underline"
                onClick={() => navigate("/metas")}
              >
                Gerenciar →
              </button>
            </div>
            <MetaProgress
              label="Faturamento bruto"
              atual={realizado.faturamento}
              meta={metaMensal.valor_meta}
              color={pctMeta! >= 100 ? "hsl(142,71%,45%)" : pctMeta! >= 70 ? "hsl(243,75%,59%)" : "hsl(38,92%,50%)"}
            />
            <div className="grid grid-cols-3 gap-3 pt-1">
              <div className="text-center">
                <p className="text-lg font-bold tabular-nums text-foreground">{realizado.qtdVendas}</p>
                <p className="text-xs text-muted-foreground">Vendas</p>
              </div>
              <div className="text-center">
                <p className="text-lg font-bold tabular-nums text-foreground">{fmt(realizado.ticketMedio)}</p>
                <p className="text-xs text-muted-foreground">Ticket médio</p>
              </div>
              <div className="text-center">
                <p className={`text-lg font-bold tabular-nums ${pctMeta! >= 100 ? "text-success" : pctMeta! >= 70 ? "text-primary" : "text-warning"}`}>
                  {pctMeta !== null ? fmtPct(pctMeta) : "—"}
                </p>
                <p className="text-xs text-muted-foreground">da meta</p>
              </div>
            </div>
          </div>
        )}

        {/* ── Chart ── */}
        {isAdmin && chartData.length > 0 && (
          <div className="bg-card border border-border rounded-xl p-4 animate-fade-in" style={{ animationDelay: "350ms" }}>
            <div className="flex items-center justify-between mb-4">
              <div>
                <p className="text-sm font-semibold text-foreground">Faturamento Diário</p>
                <p className="text-xs text-muted-foreground">{format(startOfMonth(hoje), "MMMM", { locale: ptBR })} vs. mês anterior</p>
              </div>
              <div className="flex items-center gap-3 text-xs text-muted-foreground">
                <span className="flex items-center gap-1.5">
                  <span className="inline-block w-3 h-0.5 rounded bg-primary" /> Atual
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="inline-block w-3 h-0.5 rounded bg-muted-foreground opacity-50" /> Anterior
                </span>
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
                <XAxis
                  dataKey="data"
                  tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }}
                  axisLine={false}
                  tickLine={false}
                  interval="preserveStartEnd"
                />
                <YAxis
                  tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={fmtShort}
                  width={52}
                />
                <Tooltip content={<CustomTooltip />} />
                <Area
                  type="monotone"
                  dataKey="anterior"
                  name="Mês anterior"
                  stroke="hsl(215,20%,57%)"
                  strokeWidth={1.5}
                  strokeDasharray="4 4"
                  fill="url(#gradAnterior)"
                  dot={false}
                />
                <Area
                  type="monotone"
                  dataKey="atual"
                  name="Mês atual"
                  stroke="hsl(243,75%,59%)"
                  strokeWidth={2}
                  fill="url(#gradAtual)"
                  dot={false}
                  activeDot={{ r: 4, strokeWidth: 2, stroke: "hsl(var(--background))" }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        )}

        {/* ── Navigation ── */}
        <div className="space-y-2">
          <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider px-1">Módulos</p>

          {/* Consolidado */}
          {isAdmin && isGrupo && (
            <NavItem icon={Globe} label="Visão Consolidada" description="Métricas de todas as unidades" onClick={() => navigate("/dashboard-consolidado")} badge="Grupo" highlight />
          )}

          {/* Metas */}
          {isAdmin && (
            <NavItem icon={Target} label="Metas & Projeção" description="Defina metas, projeções e simule cenários" onClick={() => navigate("/metas")} badge="Novo" highlight />
          )}

          {!isBalconista && (
            <NavItem icon={ClipboardList} label="Comandas" description="Abrir, gerenciar e fechar comandas" onClick={() => navigate("/comandas")} />
          )}

          {isAdmin && (
            <NavItem icon={BookOpen} label="Cardápio" description="Categorias, produtos e fichas técnicas" onClick={() => navigate("/cardapio")} />
          )}

          {!isBalconista && (
            <NavItem icon={ChefHat} label="Painel de Produção" description="Controle de preparo e envio por item" onClick={() => navigate("/producao")} />
          )}

          {(isAdmin || isBalconista) && (
            <NavItem icon={ConciergeBell} label="Central do Balcão" description="Recebimento em tempo real" onClick={() => navigate("/central-balcao")} />
          )}

          <NavItem icon={Wallet} label="Caixa" description="Abertura, controle e fechamento de caixa" onClick={() => navigate("/caixa")} />

          {isAdmin && (
            <NavItem icon={Receipt} label="Gestão de Gastos" description="Fixos, variáveis e histórico mensal" onClick={() => navigate("/gastos-financeiros")} />
          )}

          {isAdmin && (
            <NavItem icon={Package} label="Estoque" description="Controle de estoque por produto" onClick={() => navigate("/estoque")} />
          )}

          {/* Produção interna */}
          {isAdmin && (
            <div className="rounded-xl border border-border overflow-hidden bg-card">
              <button
                className="w-full flex items-center gap-3.5 px-4 py-3.5 hover:bg-muted/50 transition-all duration-200 text-left group"
                onClick={() => setProducaoOpen(o => !o)}
              >
                <div className="p-2 rounded-lg bg-muted text-muted-foreground group-hover:text-primary group-hover:bg-primary/10 transition-colors shrink-0">
                  <Boxes className="h-4 w-4" />
                </div>
                <div className="flex-1">
                  <span className="text-sm font-semibold text-foreground">Produção Interna</span>
                  <p className="text-xs text-muted-foreground">Insumos e preparos com cálculo de custo</p>
                </div>
                <ChevronRight className={`h-4 w-4 text-muted-foreground transition-transform duration-200 ${producaoOpen ? "rotate-90" : ""}`} />
              </button>
              {producaoOpen && (
                <div className="border-t border-border divide-y divide-border">
                  {[
                    { icon: Boxes, label: "Insumos", desc: "Matérias-primas e ingredientes", path: "/insumos" },
                    { icon: FlaskConical, label: "Preparos", desc: "Receitas e custo de produção", path: "/preparos" },
                  ].map(({ icon: I, label, desc, path }) => (
                    <button
                      key={path}
                      className="w-full flex items-center gap-3 px-6 py-3 hover:bg-muted/50 transition-colors text-left group"
                      onClick={() => navigate(path)}
                    >
                      <I className="h-4 w-4 text-muted-foreground group-hover:text-primary transition-colors" />
                      <div className="flex-1">
                        <p className="text-sm font-medium text-foreground">{label}</p>
                        <p className="text-xs text-muted-foreground">{desc}</p>
                      </div>
                      <ChevronRight className="h-3.5 w-3.5 text-muted-foreground" />
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {isAdmin && (
            <NavItem icon={LayoutDashboard} label="Dashboard Gerencial" description="Resumo em tempo real, pico de vendas e cancelamentos" onClick={() => navigate("/dashboard-gerencial")} />
          )}

          {isAdmin && (
            <NavItem icon={BarChart3} label="Relatórios" description="Faturamento, produtos mais vendidos e performance" onClick={() => navigate("/relatorios")} />
          )}

          {isAdmin && (
            <NavItem icon={Settings} label="Configurações" description="Estilo de comanda e preferências" onClick={() => navigate("/configuracoes")} />
          )}
        </div>

        {/* ── Footer ── */}
        <div className="flex items-center justify-between pt-2">
          <p className="text-xs text-muted-foreground">{usuario.nome} · {usuario.tipo}</p>
          <Button variant="ghost" size="sm" className="h-7 gap-1.5 text-xs text-muted-foreground" onClick={signOut}>
            <LogOut className="h-3.5 w-3.5" /> Sair
          </Button>
        </div>
      </div>
    </div>
  );
}
