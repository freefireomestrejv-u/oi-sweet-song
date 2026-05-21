import { useNavigate, Navigate, Link } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import { useUnidades } from "@/hooks/useUnidades";
import { supabase } from "@/integrations/supabase/client";
import { getDataBrasilia } from "@/utils/dataBrasilia";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowLeft, Building2, TrendingUp, ClipboardList, Wallet,
  Loader2, MoreHorizontal, ChevronRight, CircleDot,
} from "lucide-react";
import { formatBRL, formatBRLShort } from "@/utils/format";
import { CardOS, ButtonOS } from "@/utils/themeDesignSystem";

interface UnidadeMetrics {
  unidadeId: string;
  nomeUnidade: string;
  totalFaturado: number;
  qtdComandas: number;
  ticketMedio: number;
  caixaAberto: boolean;
}

export default function DashboardConsolidado() {
  const { usuario, loading: authLoading } = useAuth();
  const { unidades, loading: unidadesLoading } = useUnidades();
  const navigate = useNavigate();

  const { data: metricas = [], isLoading } = useQuery({
    queryKey: ["dashboard-consolidado", unidades.map((u) => u.id).join(",")],
    enabled: unidades.length > 0 && !!usuario,
    queryFn: async () => {
      const hoje = getDataBrasilia();
      const dataInicio = new Date(hoje.getFullYear(), hoje.getMonth(), 1).toISOString().split("T")[0];
      const dataFim = hoje.toISOString().split("T")[0];

      const resultados: UnidadeMetrics[] = [];

      // Fetch all unidades in parallel instead of sequentially
      const results = await Promise.all(unidades.map(async (unidade) => {
        const [{ data: comandas }, { data: caixas }] = await Promise.all([
          supabase
            .from("comandas")
            .select("valor_total")
            .eq("estabelecimento_id", unidade.id)
            .eq("status", "fechada")
            .gte("closed_at", dataInicio)
            .lte("closed_at", dataFim + "T23:59:59"),
          supabase
            .from("caixas")
            .select("id")
            .eq("estabelecimento_id", unidade.id)
            .eq("status", "aberto")
            .limit(1),
        ]);

        const totalFaturado = (comandas ?? []).reduce((s, c) => s + (c.valor_total ?? 0), 0);
        const qtdComandas = (comandas ?? []).length;

        return {
          unidadeId: unidade.id,
          nomeUnidade: unidade.nome,
          totalFaturado,
          qtdComandas,
          ticketMedio: qtdComandas > 0 ? totalFaturado / qtdComandas : 0,
          caixaAberto: (caixas ?? []).length > 0,
        };
      }));

      return results;
    },
  });

  if (!usuario) return <Navigate to="/login" replace />;
  if (usuario.tipo !== "admin") return <Navigate to="/" replace />;

  const totalGeral = metricas.reduce((s, m) => s + m.totalFaturado, 0);
  const totalComandas = metricas.reduce((s, m) => s + m.qtdComandas, 0);
  const ticketGeral = totalComandas > 0 ? totalGeral / totalComandas : 0;
  const melhorUnidade = [...metricas].sort((a, b) => b.totalFaturado - a.totalFaturado)[0];

  return (
    <div className="min-h-full bg-background p-4 pb-[max(env(safe-area-inset-bottom,0px),2rem)] font-sans text-foreground sm:p-6 lg:p-8 selection:bg-primary/30 selection:text-primary">
      <div className="mx-auto max-w-[1400px]">

        {/* Header */}
        <header className="mb-8 flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
          <div className="flex items-center gap-4">
            <button
              onClick={() => navigate("/")}
              className="flex h-12 w-12 items-center justify-center rounded-full border border-border bg-card text-muted-foreground hover:bg-accent hover:text-foreground transition-colors"
            >
              <ArrowLeft className="h-5 w-5" />
            </button>
            <div>
              <h1 className="text-3xl font-bold leading-tight text-foreground">Visão Consolidada</h1>
              <p className="text-xs text-muted-foreground">Todas as unidades · mês atual</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold uppercase tracking-widest text-muted-foreground">
              {metricas.length} {metricas.length === 1 ? "unidade" : "unidades"}
            </span>
          </div>
        </header>

        {isLoading ? (
          <div className="flex justify-center py-20">
            <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
          </div>
        ) : (
          <>
            {/* ── Hero KPIs */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 mb-6">
              {/* Faturamento Total */}
              <CardOS variant="orange" className="justify-center min-h-[140px]">
                <p className="text-xs font-black uppercase tracking-widest opacity-60">Faturamento Total</p>
                <h2 className="text-3xl sm:text-4xl font-black tracking-tight mt-1 whitespace-nowrap">
                  {formatBRLShort(totalGeral)}
                </h2>
              </CardOS>

              {/* Comandas */}
              <CardOS variant="dark" className="justify-center min-h-[140px]">
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-xs font-black uppercase tracking-widest text-muted-foreground">Comandas</p>
                    <h2 className="text-3xl sm:text-4xl font-black text-foreground mt-1">{totalComandas}</h2>
                  </div>
                  <div className="h-10 w-10 rounded-xl bg-muted flex items-center justify-center">
                    <ClipboardList className="h-5 w-5 text-muted-foreground" />
                  </div>
                </div>
              </CardOS>

              {/* Ticket Médio */}
              <CardOS variant="dark" className="justify-center min-h-[140px]">
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-xs font-black uppercase tracking-widest text-muted-foreground">Ticket Médio</p>
                    <h2 className="text-3xl sm:text-4xl font-black text-foreground mt-1 whitespace-nowrap">{formatBRL(ticketGeral)}</h2>
                  </div>
                  <div className="h-10 w-10 rounded-xl bg-muted flex items-center justify-center">
                    <Wallet className="h-5 w-5 text-muted-foreground" />
                  </div>
                </div>
              </CardOS>
            </div>

            {/* ── Melhor Unidade Destaque */}
            {melhorUnidade && metricas.length > 1 && (
              <CardOS variant="outline" className="mb-6">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="h-10 w-10 rounded-xl bg-primary/10 flex items-center justify-center">
                      <TrendingUp className="h-5 w-5 text-primary" />
                    </div>
                    <div>
                      <p className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Melhor Performance</p>
                      <p className="text-lg font-bold text-foreground">{melhorUnidade.nomeUnidade}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-6 pl-13 sm:pl-0">
                    <div className="text-right">
                      <p className="text-xs text-muted-foreground">Faturamento</p>
                      <p className="text-lg font-bold text-primary">{formatBRL(melhorUnidade.totalFaturado)}</p>
                    </div>
                    <div className="text-right">
                      <p className="text-xs text-muted-foreground">Comandas</p>
                      <p className="text-lg font-bold text-foreground">{melhorUnidade.qtdComandas}</p>
                    </div>
                  </div>
                </div>
              </CardOS>
            )}

            {/* ── Cards por Unidade */}
            <div className="space-y-2 mb-4">
              <div className="flex items-center gap-2 px-2">
                <Building2 className="h-4 w-4 text-muted-foreground" />
                <p className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Por Unidade</p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {metricas.map((m) => {
                const pct = totalGeral > 0 ? (m.totalFaturado / totalGeral) * 100 : 0;
                return (
                  <CardOS key={m.unidadeId} variant="dark" className="gap-4">
                    {/* Header */}
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="h-10 w-10 rounded-xl bg-muted flex items-center justify-center shrink-0">
                          <Building2 className="h-5 w-5 text-muted-foreground" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-foreground truncate">{m.nomeUnidade}</p>
                          <p className="text-xs text-muted-foreground">{pct.toFixed(1)}% do total</p>
                        </div>
                      </div>
                      {m.caixaAberto && (
                        <span className="flex items-center gap-1.5 text-xs font-bold text-primary bg-primary/10 px-3 py-1.5 rounded-full shrink-0">
                          <CircleDot className="h-3 w-3" />
                          Caixa aberto
                        </span>
                      )}
                    </div>

                    {/* Progress bar */}
                    <div className="h-2 rounded-full bg-muted overflow-hidden">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-orange-400 to-amber-500 transition-all duration-700"
                        style={{ width: `${Math.max(pct, 2)}%` }}
                      />
                    </div>

                    {/* Metrics */}
                    <div className="grid grid-cols-1 gap-3">
                      <div className="rounded-xl bg-muted/50 p-3 text-center">
                        <p className="text-xs text-muted-foreground mb-1">Faturamento</p>
                        <p className="text-sm font-bold text-foreground whitespace-nowrap">{formatBRL(m.totalFaturado)}</p>
                      </div>
                      <div className="rounded-xl bg-muted/50 p-3 text-center">
                        <p className="text-xs text-muted-foreground mb-1">Comandas</p>
                        <p className="text-sm font-bold text-foreground">{m.qtdComandas}</p>
                      </div>
                      <div className="rounded-xl bg-muted/50 p-3 text-center">
                        <p className="text-xs text-muted-foreground mb-1">Ticket Médio</p>
                        <p className="text-sm font-bold text-foreground whitespace-nowrap">{formatBRL(m.ticketMedio)}</p>
                      </div>
                    </div>
                  </CardOS>
                );
              })}
            </div>

            {metricas.length === 0 && (
              <CardOS variant="outline" className="items-center justify-center py-16">
                <Building2 className="h-10 w-10 text-muted-foreground/50 mb-3" />
                <p className="text-sm text-muted-foreground">Nenhum dado encontrado para o mês atual.</p>
              </CardOS>
            )}
          </>
        )}

      </div>
    </div>
  );
}
