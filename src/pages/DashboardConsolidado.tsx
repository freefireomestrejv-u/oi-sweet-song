import { useNavigate, Link } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import { useUnidades } from "@/hooks/useUnidades";
import { supabase } from "@/integrations/supabase/client";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Navigate } from "react-router-dom";
import {
  ArrowLeft, TrendingUp, ClipboardList, Wallet, Building2, Loader2,
} from "lucide-react";

function formatBRL(v: number) {
  return v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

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
      const hoje = new Date();
      const dataInicio = new Date(hoje.getFullYear(), hoje.getMonth(), 1).toISOString().split("T")[0];
      const dataFim = hoje.toISOString().split("T")[0];

      const resultados: UnidadeMetrics[] = [];

      for (const unidade of unidades) {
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

        resultados.push({
          unidadeId: unidade.id,
          nomeUnidade: unidade.nome,
          totalFaturado,
          qtdComandas,
          ticketMedio: qtdComandas > 0 ? totalFaturado / qtdComandas : 0,
          caixaAberto: (caixas ?? []).length > 0,
        });
      }

      return resultados;
    },
  });

  if (authLoading || unidadesLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!usuario) return <Navigate to="/login" replace />;
  if (usuario.tipo !== "admin") return <Navigate to="/" replace />;

  const totalGeral = metricas.reduce((s, m) => s + m.totalFaturado, 0);
  const totalComandas = metricas.reduce((s, m) => s + m.qtdComandas, 0);
  const ticketGeral = totalComandas > 0 ? totalGeral / totalComandas : 0;

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b px-4 py-3 flex items-center gap-3">
        <Link to="/">
          <Button variant="ghost" size="icon">
            <ArrowLeft className="h-4 w-4" />
          </Button>
        </Link>
        <div>
          <h1 className="text-lg font-bold text-foreground">Dashboard Consolidado</h1>
          <p className="text-xs text-muted-foreground">Todas as unidades · mês atual</p>
        </div>
      </header>

      <div className="max-w-2xl mx-auto p-4 space-y-4">
        {/* Totais consolidados */}
        <div className="grid grid-cols-3 gap-3">
          <Card>
            <CardContent className="py-3 px-3 text-center">
              <p className="text-xs text-muted-foreground mb-1">Faturamento</p>
              <p className="text-base font-bold text-foreground">{formatBRL(totalGeral)}</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="py-3 px-3 text-center">
              <p className="text-xs text-muted-foreground mb-1">Comandas</p>
              <p className="text-base font-bold text-foreground">{totalComandas}</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="py-3 px-3 text-center">
              <p className="text-xs text-muted-foreground mb-1">Ticket Médio</p>
              <p className="text-base font-bold text-foreground">{formatBRL(ticketGeral)}</p>
            </CardContent>
          </Card>
        </div>

        {/* Métricas por unidade */}
        <div className="space-y-2">
          <p className="text-sm font-semibold text-foreground flex items-center gap-2">
            <Building2 className="h-4 w-4 text-primary" />
            Por Unidade
          </p>

          {isLoading ? (
            <div className="flex justify-center py-8">
              <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
            </div>
          ) : metricas.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-6">Nenhum dado encontrado.</p>
          ) : (
            metricas.map((m) => (
              <Card key={m.unidadeId}>
                <CardHeader className="pb-2 pt-3 px-4">
                  <CardTitle className="text-sm font-semibold flex items-center gap-2">
                    <Building2 className="h-4 w-4 text-muted-foreground" />
                    {m.nomeUnidade}
                    {m.caixaAberto && (
                      <span className="text-xs bg-primary/10 text-primary rounded px-1.5 py-0.5 font-medium">
                        Caixa aberto
                      </span>
                    )}
                  </CardTitle>
                </CardHeader>
                <CardContent className="px-4 pb-3">
                  <div className="grid grid-cols-3 gap-3 text-center">
                    <div>
                      <p className="text-xs text-muted-foreground">Faturamento</p>
                      <p className="text-sm font-bold text-foreground">{formatBRL(m.totalFaturado)}</p>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">Comandas</p>
                      <p className="text-sm font-bold text-foreground">{m.qtdComandas}</p>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">Ticket Médio</p>
                      <p className="text-sm font-bold text-foreground">{formatBRL(m.ticketMedio)}</p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
