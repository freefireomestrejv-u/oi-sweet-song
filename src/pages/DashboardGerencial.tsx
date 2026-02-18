import { useState, useEffect, useCallback } from "react";
import { useAuth } from "@/hooks/useAuth";
import { Navigate, Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { AlertasValidade } from "@/components/validade/AlertasValidade";
import {
  ArrowLeft,
  TrendingUp,
  TrendingDown,
  Wallet,
  ShoppingBag,
  Clock,
  XCircle,
  CreditCard,
  BarChart2,
  RefreshCw,
  CalendarDays,
  Receipt,
  Minus,
  AlertTriangle,
} from "lucide-react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  Cell,
} from "recharts";
import { format, subDays, startOfDay, endOfDay } from "date-fns";
import { ptBR } from "date-fns/locale";

// ── helpers ────────────────────────────────────────────────
function fmt(val: number) {
  return `R$ ${Number(val).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}
function fmtPct(val: number) {
  return `${Number(val).toFixed(1)}%`;
}

const todayStr = () => format(new Date(), "yyyy-MM-dd");

const PERIODO_OPTIONS = [
  { label: "Hoje", value: "hoje" },
  { label: "Ontem", value: "ontem" },
  { label: "Últimos 7 dias", value: "7dias" },
  { label: "Últimos 30 dias", value: "30dias" },
  { label: "Personalizado", value: "custom" },
];

const FORMA_LABEL: Record<string, string> = {
  dinheiro: "Dinheiro",
  credito: "Crédito",
  debito: "Débito",
  pix: "PIX",
  outros: "Outros",
};

const FORMA_COLOR: Record<string, string> = {
  dinheiro: "hsl(142, 71%, 45%)",
  credito: "hsl(217, 91%, 60%)",
  debito: "hsl(262, 80%, 55%)",
  pix: "hsl(38, 92%, 50%)",
  outros: "hsl(215, 16%, 47%)",
};

// ── types ──────────────────────────────────────────────────
type Resumo = {
  total_vendido: number;
  total_recebido: number;
  total_aberto: number;
  ticket_medio: number;
  qtd_comandas: number;
};

type ConfigImposto = {
  tipo_imposto: string | null;
  percentual_imposto: number;
  valor_das: number;
};

type ProdutoRow = {
  nome_produto: string;
  quantidade_total: number;
  total_faturado: number;
  percentual: number;
};

type PagamentoRow = {
  forma_pagamento: string;
  total: number;
  percentual: number;
};

type HoraPicoRow = {
  hora: string;
  total: number;
};

type CancelamentoData = {
  total_itens: number;
  valor_total: number;
  produto_mais_cancelado: string;
  percentual: number;
};

type CaixaRow = {
  id: string;
  aberto_em: string;
  fechado_em: string | null;
  nome_aberto_por: string | null;
  nome_fechado_por: string | null;
  valor_inicial: number;
  total_geral: number;
  total_dinheiro: number;
  valor_contado_dinheiro: number | null;
  diferenca_dinheiro: number | null;
  status: string;
};

// ── sub-components ─────────────────────────────────────────
function SummaryCard({
  icon: Icon,
  label,
  value,
  sub,
  color,
}: {
  icon: React.ElementType;
  label: string;
  value: string;
  sub?: string;
  color?: string;
}) {
  return (
    <Card>
      <CardContent className="pt-5 pb-4 px-4">
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1 flex-1 min-w-0">
            <p className="text-xs text-muted-foreground font-medium uppercase tracking-wide">{label}</p>
            <p className={`text-xl font-bold truncate ${color ?? "text-foreground"}`}>{value}</p>
            {sub && <p className="text-xs text-muted-foreground">{sub}</p>}
          </div>
          <div className="p-2 rounded-lg bg-muted shrink-0">
            <Icon className="h-4 w-4 text-muted-foreground" />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function PaymentBar({ forma_pagamento, total, percentual }: PagamentoRow) {
  const forma = forma_pagamento;
  const label = FORMA_LABEL[forma] ?? forma;
  const color = FORMA_COLOR[forma] ?? "hsl(215,16%,47%)";
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between text-sm">
        <span className="font-medium text-foreground">{label}</span>
        <div className="flex items-center gap-3">
          <span className="text-xs text-muted-foreground">{fmtPct(percentual)}</span>
          <span className="font-semibold text-foreground">{fmt(total)}</span>
        </div>
      </div>
      <div className="h-2 rounded-full bg-muted overflow-hidden">
        <div
          className="h-full rounded-full transition-all duration-500"
          style={{ width: `${percentual}%`, backgroundColor: color }}
        />
      </div>
    </div>
  );
}

// ── main ────────────────────────────────────────────────────
export default function DashboardGerencial() {
  const { usuario, loading } = useAuth();

  const [periodo, setPeriodo] = useState<string>("hoje");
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

  // Derive dates from period selection
  useEffect(() => {
    const t = todayStr();
    if (periodo === "hoje") {
      setDataInicio(t);
      setDataFim(t);
    } else if (periodo === "ontem") {
      const y = format(subDays(new Date(), 1), "yyyy-MM-dd");
      setDataInicio(y);
      setDataFim(y);
    } else if (periodo === "7dias") {
      setDataInicio(format(subDays(new Date(), 6), "yyyy-MM-dd"));
      setDataFim(t);
    } else if (periodo === "30dias") {
      setDataInicio(format(subDays(new Date(), 29), "yyyy-MM-dd"));
      setDataFim(t);
    }
  }, [periodo]);

  const fetchData = useCallback(async () => {
    if (!dataInicio || !dataFim) return;
    setIsLoading(true);
    try {
      const ini = dataInicio;
      const fim = dataFim;

      // All queries in parallel
      const [
        rResumo,
        rPagamentos,
        rProdutos,
        rCaixas,
        rItensTotal,
        rCancelados,
        rHoras,
        rAberto,
        rCfgImposto,
        rGastosFixos,
        rGastosVariaveis,
        rPerdas,
      ] = await Promise.all([
        // Resumo: comandas fechadas
        supabase.rpc("get_relatorio_resumo", { p_data_inicio: ini, p_data_fim: fim }),

        // Pagamentos: via RPC
        supabase.rpc("get_relatorio_pagamentos", { p_data_inicio: ini, p_data_fim: fim }),

        // Produtos
        supabase.rpc("get_relatorio_produtos", { p_data_inicio: ini, p_data_fim: fim }),

        // Caixas: busca caixas do período
        supabase
          .from("caixas")
          .select("id, aberto_em, fechado_em, valor_inicial, total_geral, total_dinheiro, valor_contado_dinheiro, diferenca_dinheiro, status, aberto_por, fechado_por")
          .gte("aberto_em", ini + "T00:00:00")
          .lte("aberto_em", fim + "T23:59:59")
          .order("aberto_em", { ascending: false }),

        // Itens totais não cancelados para calcular percentual de cancelamento
        supabase
          .from("comanda_itens")
          .select("subtotal, quantidade")
          .eq("status_item", "concluido"),

        // Itens cancelados
        supabase
          .from("comanda_itens")
          .select("subtotal, quantidade, nome_produto")
          .eq("status_item", "cancelado"),

        // Horário de pico: comandas fechadas no período com closed_at
        supabase
          .from("comandas")
          .select("closed_at, valor_total")
          .eq("status", "fechada")
          .gte("closed_at", ini + "T00:00:00")
          .lte("closed_at", fim + "T23:59:59"),

        // Comandas abertas ou parcial para "total em aberto"
        supabase
          .from("comandas")
          .select("valor_total, valor_pago")
          .eq("status", "aberta"),

        // Config de imposto
        supabase
          .from("configuracoes_financeiras")
          .select("tipo_imposto, percentual_imposto, valor_das")
          .maybeSingle(),

        // Gastos fixos ativos (para cálculo de lucro)
        supabase
          .from("gastos_fixos")
          .select("valor")
          .eq("ativo", true),

        // Gastos variáveis do período
        supabase
          .from("gastos_variaveis")
          .select("valor")
          .gte("created_at", ini + "T00:00:00")
          .lte("created_at", fim + "T23:59:59"),

        // Perdas do período
        supabase
          .from("perdas")
          .select("valor_total_custo")
          .gte("created_at", ini + "T00:00:00")
          .lte("created_at", fim + "T23:59:59"),
      ]);

      // ── Resumo ──
      const resumoRow = (rResumo.data as any[])?.[0];
      const totalVendido = Number(resumoRow?.total_faturado ?? 0);
      const qtdComandas = Number(resumoRow?.qtd_comandas ?? 0);
      const ticketMedio = Number(resumoRow?.ticket_medio ?? 0);

      // Total recebido: soma dos pagamentos
      const totalRecebido = ((rPagamentos.data as any[]) ?? []).reduce(
        (acc: number, p: any) => acc + Number(p.total ?? 0),
        0
      );

      // Total aberto: sum(valor_total - valor_pago) para comandas abertas
      const totalAberto = ((rAberto.data as any[]) ?? []).reduce(
        (acc: number, c: any) => acc + Math.max(0, Number(c.valor_total ?? 0) - Number(c.valor_pago ?? 0)),
        0
      );

      setResumo({
        total_vendido: totalVendido,
        total_recebido: totalRecebido,
        total_aberto: totalAberto,
        ticket_medio: ticketMedio,
        qtd_comandas: qtdComandas,
      });

      // ── Pagamentos ──
      setPagamentos(
        ((rPagamentos.data as any[]) ?? []).map((p: any) => ({
          forma_pagamento: p.forma_pagamento,
          total: Number(p.total),
          percentual: Number(p.percentual),
        }))
      );

      // ── Produtos ──
      const prods = ((rProdutos.data as any[]) ?? []) as any[];
      const totalFaturadoProd = prods.reduce((a: number, p: any) => a + Number(p.total_faturado ?? 0), 0);
      setProdutos(
        prods.map((p: any) => ({
          nome_produto: p.nome_produto,
          quantidade_total: Number(p.quantidade_total),
          total_faturado: Number(p.total_faturado),
          percentual: totalFaturadoProd > 0 ? (Number(p.total_faturado) / totalFaturadoProd) * 100 : 0,
        }))
      );

      // ── Horário de pico ──
      const horaMap: Record<string, number> = {};
      ((rHoras.data as any[]) ?? []).forEach((c: any) => {
        if (!c.closed_at) return;
        const h = format(new Date(c.closed_at), "HH:00");
        horaMap[h] = (horaMap[h] ?? 0) + Number(c.valor_total ?? 0);
      });
      const horasSorted = Object.entries(horaMap)
        .sort((a, b) => a[0].localeCompare(b[0]))
        .map(([hora, total]) => ({ hora, total }));
      setHorasPico(horasSorted);

      // ── Cancelamentos ──
      const cancelados = (rCancelados.data as any[]) ?? [];
      const totalItensCanc = cancelados.reduce((a: number, i: any) => a + Number(i.quantidade ?? 1), 0);
      const valorTotalCanc = cancelados.reduce((a: number, i: any) => a + Number(i.subtotal ?? 0), 0);
      // Produto mais cancelado
      const cancProdMap: Record<string, number> = {};
      cancelados.forEach((i: any) => {
        cancProdMap[i.nome_produto] = (cancProdMap[i.nome_produto] ?? 0) + Number(i.quantidade ?? 1);
      });
      const maisCanc = Object.entries(cancProdMap).sort((a, b) => b[1] - a[1])[0]?.[0] ?? "—";
      // % sobre total
      const totalItensNaoCanc = ((rItensTotal.data as any[]) ?? []).reduce(
        (a: number, i: any) => a + Number(i.quantidade ?? 0),
        0
      );
      const percCanc =
        totalItensNaoCanc + totalItensCanc > 0
          ? (totalItensCanc / (totalItensNaoCanc + totalItensCanc)) * 100
          : 0;
      setCancelamentos({
        total_itens: totalItensCanc,
        valor_total: valorTotalCanc,
        produto_mais_cancelado: maisCanc,
        percentual: percCanc,
      });

      // ── Config Imposto ──
      const cfgImp = rCfgImposto.data as any;
      if (cfgImp) {
        setConfigImposto({
          tipo_imposto: cfgImp.tipo_imposto ?? null,
          percentual_imposto: Number(cfgImp.percentual_imposto ?? 0),
          valor_das: Number(cfgImp.valor_das ?? 0),
        });
      } else {
        setConfigImposto(null);
      }

      // ── Gastos total ──
      const totalFixosGastos = ((rGastosFixos.data as any[]) ?? []).reduce(
        (a: number, g: any) => a + Number(g.valor ?? 0), 0
      );
      const totalVariaveisGastos = ((rGastosVariaveis.data as any[]) ?? []).reduce(
        (a: number, g: any) => a + Number(g.valor ?? 0), 0
      );
      const totalPerdas = ((rPerdas.data as any[]) ?? []).reduce(
        (a: number, p: any) => a + Number(p.valor_total_custo ?? 0), 0
      );
      setGastosTotal(totalFixosGastos + totalVariaveisGastos + totalPerdas);
      setTotalPerdasPeriodo(totalPerdas);

      // ── Caixas ──
      // Enrich with user names
      const caixasRaw = (rCaixas.data as any[]) ?? [];
      const userIds = [
        ...new Set([
          ...caixasRaw.map((c: any) => c.aberto_por).filter(Boolean),
          ...caixasRaw.map((c: any) => c.fechado_por).filter(Boolean),
        ]),
      ];
      let usuariosMap: Record<string, string> = {};
      if (userIds.length > 0) {
        const { data: usrs } = await supabase
          .from("usuarios")
          .select("id, nome")
          .in("id", userIds);
        (usrs ?? []).forEach((u: any) => {
          usuariosMap[u.id] = u.nome;
        });
      }
      setCaixas(
        caixasRaw.map((c: any) => ({
          id: c.id,
          aberto_em: c.aberto_em,
          fechado_em: c.fechado_em,
          nome_aberto_por: usuariosMap[c.aberto_por] ?? null,
          nome_fechado_por: c.fechado_por ? (usuariosMap[c.fechado_por] ?? null) : null,
          valor_inicial: Number(c.valor_inicial ?? 0),
          total_geral: Number(c.total_geral ?? 0),
          total_dinheiro: Number(c.total_dinheiro ?? 0),
          valor_contado_dinheiro: c.valor_contado_dinheiro != null ? Number(c.valor_contado_dinheiro) : null,
          diferenca_dinheiro: c.diferenca_dinheiro != null ? Number(c.diferenca_dinheiro) : null,
          status: c.status,
        }))
      );

      setLastUpdated(new Date());
    } catch (err: any) {
      console.error("Erro ao buscar dados:", err);
    } finally {
      setIsLoading(false);
    }
  }, [dataInicio, dataFim]);

  // Auto-fetch when dates change
  useEffect(() => {
    fetchData();
  }, [fetchData]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <p className="text-muted-foreground">Carregando...</p>
      </div>
    );
  }
  if (!usuario) return <Navigate to="/login" replace />;

  const periodoLabel =
    dataInicio === dataFim
      ? format(new Date(dataInicio + "T12:00:00"), "dd/MM/yyyy", { locale: ptBR })
      : `${format(new Date(dataInicio + "T12:00:00"), "dd/MM/yyyy", { locale: ptBR })} – ${format(new Date(dataFim + "T12:00:00"), "dd/MM/yyyy", { locale: ptBR })}`;

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="border-b px-4 py-3 flex items-center gap-3 sticky top-0 bg-background z-10">
        <Link to="/">
          <Button variant="ghost" size="icon">
            <ArrowLeft className="h-4 w-4" />
          </Button>
        </Link>
        <div className="flex-1 min-w-0">
          <h1 className="text-lg font-bold text-foreground leading-none">Dashboard Gerencial</h1>
          <p className="text-xs text-muted-foreground mt-0.5">{periodoLabel}</p>
        </div>
        <Button variant="ghost" size="icon" onClick={fetchData} disabled={isLoading}>
          <RefreshCw className={`h-4 w-4 ${isLoading ? "animate-spin" : ""}`} />
        </Button>
      </header>

      <div className="max-w-5xl mx-auto p-4 space-y-6">

        {/* ─── Filtro de período ─── */}
        <Card>
          <CardContent className="pt-4 pb-3">
            <div className="flex flex-wrap gap-2">
              {PERIODO_OPTIONS.map((opt) => (
                <Button
                  key={opt.value}
                  size="sm"
                  variant={periodo === opt.value ? "default" : "outline"}
                  onClick={() => setPeriodo(opt.value)}
                >
                  {opt.label}
                </Button>
              ))}
            </div>
            {periodo === "custom" && (
              <div className="grid grid-cols-2 gap-3 mt-3">
                <div className="space-y-1">
                  <label className="text-xs text-muted-foreground font-medium">Data inicial</label>
                  <input
                    type="date"
                    value={dataInicio}
                    onChange={(e) => setDataInicio(e.target.value)}
                    className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs text-muted-foreground font-medium">Data final</label>
                  <input
                    type="date"
                    value={dataFim}
                    onChange={(e) => setDataFim(e.target.value)}
                    className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                  />
                </div>
              </div>
            )}
            {lastUpdated && (
              <p className="text-xs text-muted-foreground mt-2">
                Atualizado em {format(lastUpdated, "HH:mm:ss", { locale: ptBR })}
              </p>
            )}
          </CardContent>
        </Card>

        {/* ─── 1. Cards de Resumo ─── */}
        <section className="space-y-3">
          <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">Resumo do período</h2>
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
            <SummaryCard
              icon={TrendingUp}
              label="Total Vendido"
              value={resumo ? fmt(resumo.total_vendido) : "—"}
              color="text-foreground"
            />
            <SummaryCard
              icon={Wallet}
              label="Total Recebido"
              value={resumo ? fmt(resumo.total_recebido) : "—"}
              color="text-foreground"
            />
            <SummaryCard
              icon={TrendingDown}
              label="Em Aberto"
              value={resumo ? fmt(resumo.total_aberto) : "—"}
              color={resumo && resumo.total_aberto > 0 ? "text-destructive" : "text-foreground"}
            />
            <SummaryCard
              icon={CreditCard}
              label="Ticket Médio"
              value={resumo ? fmt(resumo.ticket_medio) : "—"}
            />
            <SummaryCard
              icon={ShoppingBag}
              label="Comandas"
              value={resumo ? String(resumo.qtd_comandas) : "—"}
              sub="fechadas no período"
            />
          </div>
        </section>

        {/* ─── Lucro e Imposto ─── */}
        {(() => {
          const faturamento = resumo?.total_vendido ?? 0;
          const impostoEstimado = configImposto?.tipo_imposto === "percentual"
            ? faturamento * ((configImposto.percentual_imposto) / 100)
            : configImposto?.tipo_imposto === "fixo"
            ? configImposto.valor_das
            : 0;
          const lucroBruto = faturamento - gastosTotal;
          const lucroLiquido = lucroBruto - impostoEstimado;

          return (
            <section className="space-y-3">
              <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">Resultado financeiro</h2>
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                <SummaryCard
                  icon={Receipt}
                  label="Imposto Estimado"
                  value={configImposto?.tipo_imposto ? fmt(impostoEstimado) : "Não config."}
                  sub={configImposto?.tipo_imposto === "percentual"
                    ? `${configImposto.percentual_imposto}% do faturamento`
                    : configImposto?.tipo_imposto === "fixo"
                    ? "DAS fixo mensal"
                    : "Configure em Gastos → Imposto"}
                  color={configImposto?.tipo_imposto ? "text-destructive" : "text-muted-foreground"}
                />
                <SummaryCard
                  icon={AlertTriangle}
                  label="Custo de Perdas"
                  value={fmt(totalPerdasPeriodo)}
                  sub={totalPerdasPeriodo > 0 ? "Registradas no período" : "Sem perdas no período"}
                  color={totalPerdasPeriodo > 0 ? "text-destructive" : "text-muted-foreground"}
                />
                <SummaryCard
                  icon={TrendingUp}
                  label="Lucro Bruto"
                  value={resumo ? fmt(lucroBruto) : "—"}
                  sub="Faturamento – Gastos – Perdas"
                  color={lucroBruto >= 0 ? "text-foreground" : "text-destructive"}
                />
                <SummaryCard
                  icon={Minus}
                  label="Lucro Líquido"
                  value={resumo ? fmt(lucroLiquido) : "—"}
                  sub="Lucro Bruto – Imposto"
                  color={lucroLiquido >= 0 ? "text-foreground" : "text-destructive"}
                />
              </div>
            </section>
          );
        })()}

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">

          {/* Horário de pico */}
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm flex items-center gap-2">
                <Clock className="h-4 w-4 text-primary" />
                Horário de Pico
              </CardTitle>
            </CardHeader>
            <CardContent>
              {horasPico.length === 0 ? (
                <p className="text-sm text-muted-foreground py-4 text-center">Sem dados no período</p>
              ) : (
                <ResponsiveContainer width="100%" height={200}>
                  <BarChart data={horasPico} margin={{ top: 0, right: 0, left: -20, bottom: 0 }}>
                    <XAxis
                      dataKey="hora"
                      tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }}
                      axisLine={false}
                      tickLine={false}
                      tickFormatter={(v) => `R$${(v / 1000).toFixed(0)}k`}
                    />
                    <Tooltip
                      formatter={(v: number) => [fmt(v), "Total"]}
                      contentStyle={{
                        backgroundColor: "hsl(var(--card))",
                        border: "1px solid hsl(var(--border))",
                        borderRadius: "8px",
                        fontSize: "12px",
                      }}
                    />
                    <Bar dataKey="total" radius={[4, 4, 0, 0]}>
                      {horasPico.map((entry, idx) => {
                        const maxVal = Math.max(...horasPico.map((h) => h.total));
                        const isPeak = entry.total === maxVal;
                        return (
                          <Cell
                            key={idx}
                            fill={isPeak ? "hsl(var(--primary))" : "hsl(var(--muted))"}
                          />
                        );
                      })}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              )}
            </CardContent>
          </Card>

          {/* Formas de pagamento */}
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm flex items-center gap-2">
                <CreditCard className="h-4 w-4 text-primary" />
                Formas de Pagamento
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {pagamentos.length === 0 ? (
                <p className="text-sm text-muted-foreground py-4 text-center">Sem pagamentos no período</p>
              ) : (
                pagamentos.map((p) => (
                  <PaymentBar key={p.forma_pagamento} {...p} />
                ))
              )}
            </CardContent>
          </Card>
        </div>

        {/* ─── 4. Cancelamentos ─── */}
        {cancelamentos && cancelamentos.total_itens > 0 && (
          <Card className="border-destructive/30">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm flex items-center gap-2">
                <XCircle className="h-4 w-4 text-destructive" />
                Cancelamentos
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div className="space-y-1">
                  <p className="text-xs text-muted-foreground">Itens cancelados</p>
                  <p className="text-lg font-bold text-foreground">{cancelamentos.total_itens}</p>
                </div>
                <div className="space-y-1">
                  <p className="text-xs text-muted-foreground">Valor cancelado</p>
                  <p className="text-lg font-bold text-destructive">{fmt(cancelamentos.valor_total)}</p>
                </div>
                <div className="space-y-1">
                  <p className="text-xs text-muted-foreground">Mais cancelado</p>
                  <p className="text-sm font-semibold text-foreground leading-tight">{cancelamentos.produto_mais_cancelado}</p>
                </div>
                <div className="space-y-1">
                  <p className="text-xs text-muted-foreground">% do total</p>
                  <p className="text-lg font-bold text-foreground">{fmtPct(cancelamentos.percentual)}</p>
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {/* ─── 5. Vendas por Produto ─── */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm flex items-center gap-2">
              <BarChart2 className="h-4 w-4 text-primary" />
              Vendas por Produto
              <span className="text-xs text-muted-foreground font-normal ml-1">(top 10)</span>
            </CardTitle>
          </CardHeader>
          <CardContent>
            {produtos.length === 0 ? (
              <p className="text-sm text-muted-foreground py-4 text-center">Sem vendas no período</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b">
                      <th className="text-left py-2 font-medium text-muted-foreground">Produto</th>
                      <th className="text-right py-2 font-medium text-muted-foreground">Qtd</th>
                      <th className="text-right py-2 font-medium text-muted-foreground">Faturamento</th>
                      <th className="text-right py-2 font-medium text-muted-foreground">%</th>
                    </tr>
                  </thead>
                  <tbody>
                    {produtos.map((p, i) => (
                      <tr key={i} className="border-b last:border-0 hover:bg-muted/30 transition-colors">
                        <td className="py-2.5 pr-4 font-medium text-foreground max-w-[160px] truncate">{p.nome_produto}</td>
                        <td className="py-2.5 text-right tabular-nums text-muted-foreground">{p.quantidade_total}</td>
                        <td className="py-2.5 text-right tabular-nums text-foreground">{fmt(p.total_faturado)}</td>
                        <td className="py-2.5 text-right">
                          <Badge variant="secondary" className="text-xs">{fmtPct(p.percentual)}</Badge>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>

        {/* ─── 6. Performance do Caixa ─── */}
        {caixas.length > 0 && (
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm flex items-center gap-2">
                <Wallet className="h-4 w-4 text-primary" />
                Performance do Caixa
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {caixas.map((cx) => {
                const esperado = cx.valor_inicial + cx.total_dinheiro;
                const dif = cx.diferenca_dinheiro;
                return (
                  <div key={cx.id} className="rounded-lg border p-3 space-y-3">
                    {/* Header caixa */}
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <p className="text-sm font-semibold text-foreground">
                          {cx.nome_aberto_por ? `Aberto por ${cx.nome_aberto_por}` : "Caixa"}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {format(new Date(cx.aberto_em), "dd/MM 'às' HH:mm", { locale: ptBR })}
                          {cx.fechado_em && ` → ${format(new Date(cx.fechado_em), "HH:mm", { locale: ptBR })}`}
                        </p>
                      </div>
                      <Badge
                        variant={cx.status === "aberto" ? "default" : "secondary"}
                        className="shrink-0"
                      >
                        {cx.status === "aberto" ? "Em aberto" : "Fechado"}
                      </Badge>
                    </div>

                    {/* Valores */}
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-xs">
                      <div className="space-y-0.5">
                        <p className="text-muted-foreground">Valor inicial</p>
                        <p className="font-semibold text-foreground">{fmt(cx.valor_inicial)}</p>
                      </div>
                      <div className="space-y-0.5">
                        <p className="text-muted-foreground">Total esperado</p>
                        <p className="font-semibold text-foreground">{fmt(cx.total_geral)}</p>
                      </div>
                      {cx.valor_contado_dinheiro != null && (
                        <div className="space-y-0.5">
                          <p className="text-muted-foreground">Dinheiro contado</p>
                          <p className="font-semibold text-foreground">{fmt(cx.valor_contado_dinheiro)}</p>
                        </div>
                      )}
                      {dif != null && (
                        <div className="space-y-0.5">
                          <p className="text-muted-foreground">Diferença</p>
                          <p
                            className={`font-bold ${
                              dif < 0
                                ? "text-destructive"
                                : dif > 0
                                ? "text-foreground"
                                : "text-foreground"
                            }`}
                          >
                            {dif >= 0 ? "+" : ""}{fmt(dif)}
                          </p>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </CardContent>
          </Card>
        )}

        {/* ─── Alertas de Validade ─── */}
        <AlertasValidade />

        {/* spacer */}
        <div className="h-4" />
      </div>
    </div>
  );
}
