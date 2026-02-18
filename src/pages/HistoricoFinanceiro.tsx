import { useState, useEffect } from "react";
import { useAuth } from "@/hooks/useAuth";
import { Navigate, Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import {
  ArrowLeft,
  ChevronRight,
  ChevronDown,
  History,
  TrendingDown,
} from "lucide-react";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";

// ── helpers ────────────────────────────────────────────────
function fmt(val: number) {
  return `R$ ${Number(val).toLocaleString("pt-BR", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

// ── types ──────────────────────────────────────────────────
type ItemFixo = { id: string; descricao: string; valor: number; observacao: string | null };
type ItemVariavel = { id: string; descricao: string; valor: number; observacao: string | null; data_lancamento: string | null };

type Ciclo = {
  id: string;
  data_inicio: string;
  data_fim: string;
  total_fixos: number;
  total_variaveis: number;
  total_geral: number;
  fechado_em: string;
  itens_fixos?: ItemFixo[];
  itens_variaveis?: ItemVariavel[];
  expanded: boolean;
  loadingDetail: boolean;
};

// ── CicloCard ──────────────────────────────────────────────
function CicloCard({
  ciclo,
  onToggle,
}: {
  ciclo: Ciclo;
  onToggle: () => void;
}) {
  const dataInicioLabel = format(new Date(ciclo.data_inicio + "T12:00:00"), "dd/MM/yyyy", { locale: ptBR });
  const dataFimLabel = format(new Date(ciclo.data_fim + "T12:00:00"), "dd/MM/yyyy", { locale: ptBR });
  const fechadoEmLabel = format(new Date(ciclo.fechado_em), "dd/MM/yyyy 'às' HH:mm", { locale: ptBR });

  return (
    <Card className="overflow-hidden">
      {/* Collapsed header */}
      <button
        className="w-full flex items-center gap-4 px-4 py-3 hover:bg-muted/30 transition-colors text-left"
        onClick={onToggle}
      >
        <History className="h-4 w-4 text-muted-foreground shrink-0" />
        <div className="flex-1 min-w-0">
          <p className="text-sm font-semibold text-foreground">
            {dataInicioLabel} a {dataFimLabel}
          </p>
          <p className="text-xs text-muted-foreground">Fechado em {fechadoEmLabel}</p>
        </div>
        <div className="text-right shrink-0 space-y-0.5">
          <p className="text-sm font-bold text-foreground">{fmt(ciclo.total_geral)}</p>
          <p className="text-xs text-muted-foreground">total</p>
        </div>
        {ciclo.expanded ? (
          <ChevronDown className="h-4 w-4 text-muted-foreground shrink-0" />
        ) : (
          <ChevronRight className="h-4 w-4 text-muted-foreground shrink-0" />
        )}
      </button>

      {/* Expanded detail */}
      {ciclo.expanded && (
        <div className="border-t px-4 pb-4 space-y-4 pt-3">
          {ciclo.loadingDetail ? (
            <p className="text-sm text-muted-foreground text-center py-2">Carregando detalhes...</p>
          ) : (
            <>
              {/* Resumo */}
              <div className="grid grid-cols-3 gap-3">
                <div className="rounded-lg bg-muted/50 p-3 text-center space-y-0.5">
                  <p className="text-xs text-muted-foreground">Fixos</p>
                  <p className="text-sm font-bold text-foreground">{fmt(ciclo.total_fixos)}</p>
                </div>
                <div className="rounded-lg bg-muted/50 p-3 text-center space-y-0.5">
                  <p className="text-xs text-muted-foreground">Variáveis</p>
                  <p className="text-sm font-bold text-foreground">{fmt(ciclo.total_variaveis)}</p>
                </div>
                <div className="rounded-lg bg-muted/50 p-3 text-center space-y-0.5">
                  <p className="text-xs text-muted-foreground">Total</p>
                  <p className="text-sm font-bold text-destructive">{fmt(ciclo.total_geral)}</p>
                </div>
              </div>

              {/* Gastos Fixos */}
              {(ciclo.itens_fixos?.length ?? 0) > 0 && (
                <div className="space-y-2">
                  <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                    Gastos Fixos ({ciclo.itens_fixos!.length})
                  </p>
                  {ciclo.itens_fixos!.map((item) => (
                    <div key={item.id} className="flex items-start justify-between gap-3 text-sm">
                      <div className="flex-1 min-w-0">
                        <p className="font-medium text-foreground truncate">{item.descricao}</p>
                        {item.observacao && (
                          <p className="text-xs text-muted-foreground truncate">{item.observacao}</p>
                        )}
                      </div>
                      <span className="font-semibold text-foreground shrink-0">{fmt(item.valor)}</span>
                    </div>
                  ))}
                  <Separator />
                </div>
              )}

              {/* Gastos Variáveis */}
              {(ciclo.itens_variaveis?.length ?? 0) > 0 && (
                <div className="space-y-2">
                  <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                    Gastos Variáveis ({ciclo.itens_variaveis!.length})
                  </p>
                  {ciclo.itens_variaveis!.map((item) => (
                    <div key={item.id} className="flex items-start justify-between gap-3 text-sm">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <p className="font-medium text-foreground truncate">{item.descricao}</p>
                          {item.data_lancamento && (
                            <span className="text-xs text-muted-foreground shrink-0">
                              {format(new Date(item.data_lancamento + "T12:00:00"), "dd/MM", { locale: ptBR })}
                            </span>
                          )}
                        </div>
                        {item.observacao && (
                          <p className="text-xs text-muted-foreground truncate">{item.observacao}</p>
                        )}
                      </div>
                      <span className="font-semibold text-foreground shrink-0">{fmt(item.valor)}</span>
                    </div>
                  ))}
                </div>
              )}

              {(ciclo.itens_fixos?.length ?? 0) === 0 && (ciclo.itens_variaveis?.length ?? 0) === 0 && (
                <p className="text-sm text-muted-foreground text-center py-2">Nenhum item registrado neste ciclo.</p>
              )}
            </>
          )}
        </div>
      )}
    </Card>
  );
}

// ── Main Component ─────────────────────────────────────────
export default function HistoricoFinanceiro() {
  const { usuario, loading } = useAuth();
  const [ciclos, setCiclos] = useState<Ciclo[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    if (!usuario) return;
    const fetchCiclos = async () => {
      setIsLoading(true);
      try {
        const { data, error } = await supabase
          .from("historico_ciclos")
          .select("id, data_inicio, data_fim, total_fixos, total_variaveis, total_geral, fechado_em")
          .eq("estabelecimento_id", usuario.estabelecimento_id)
          .order("data_fim", { ascending: false });

        if (error) throw error;

        setCiclos(
          ((data as any[]) ?? []).map((c) => ({
            id: c.id,
            data_inicio: c.data_inicio,
            data_fim: c.data_fim,
            total_fixos: Number(c.total_fixos),
            total_variaveis: Number(c.total_variaveis),
            total_geral: Number(c.total_geral),
            fechado_em: c.fechado_em,
            expanded: false,
            loadingDetail: false,
          }))
        );
      } catch (err: any) {
        console.error(err);
      } finally {
        setIsLoading(false);
      }
    };
    fetchCiclos();
  }, [usuario]);

  const toggleCiclo = async (cicloId: string) => {
    const idx = ciclos.findIndex((c) => c.id === cicloId);
    if (idx === -1) return;

    const ciclo = ciclos[idx];

    // Se já tem detalhes, só toggle
    if (ciclo.itens_fixos !== undefined) {
      setCiclos((prev) =>
        prev.map((c, i) => (i === idx ? { ...c, expanded: !c.expanded } : c))
      );
      return;
    }

    // Abrir e carregar detalhes
    setCiclos((prev) =>
      prev.map((c, i) => (i === idx ? { ...c, expanded: true, loadingDetail: true } : c))
    );

    try {
      const [rFixos, rVariaveis] = await Promise.all([
        supabase
          .from("historico_itens_fixos")
          .select("id, descricao, valor, observacao")
          .eq("ciclo_id", cicloId)
          .order("created_at"),
        supabase
          .from("historico_itens_variaveis")
          .select("id, descricao, valor, observacao, data_lancamento")
          .eq("ciclo_id", cicloId)
          .order("data_lancamento"),
      ]);

      setCiclos((prev) =>
        prev.map((c, i) =>
          i === idx
            ? {
                ...c,
                loadingDetail: false,
                itens_fixos: ((rFixos.data as any[]) ?? []).map((f) => ({
                  id: f.id,
                  descricao: f.descricao,
                  valor: Number(f.valor),
                  observacao: f.observacao,
                })),
                itens_variaveis: ((rVariaveis.data as any[]) ?? []).map((v) => ({
                  id: v.id,
                  descricao: v.descricao,
                  valor: Number(v.valor),
                  observacao: v.observacao,
                  data_lancamento: v.data_lancamento,
                })),
              }
            : c
        )
      );
    } catch (err: any) {
      setCiclos((prev) =>
        prev.map((c, i) =>
          i === idx ? { ...c, loadingDetail: false, itens_fixos: [], itens_variaveis: [] } : c
        )
      );
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <p className="text-muted-foreground">Carregando...</p>
      </div>
    );
  }
  if (!usuario) return <Navigate to="/login" replace />;
  if (usuario.tipo !== "admin") return <Navigate to="/" replace />;

  const totalAcumulado = ciclos.reduce((a, c) => a + c.total_geral, 0);

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b px-4 py-3 flex items-center gap-3 sticky top-0 bg-background z-10">
        <Link to="/gastos-financeiros">
          <Button variant="ghost" size="icon">
            <ArrowLeft className="h-4 w-4" />
          </Button>
        </Link>
        <div className="flex-1">
          <h1 className="text-lg font-bold text-foreground leading-none">Histórico Financeiro</h1>
          <p className="text-xs text-muted-foreground mt-0.5">{ciclos.length} ciclos arquivados</p>
        </div>
      </header>

      <div className="max-w-2xl mx-auto p-4 space-y-4">

        {/* Resumo acumulado */}
        {ciclos.length > 0 && (
          <Card>
            <CardContent className="pt-4 pb-3 px-4">
              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <p className="text-xs text-muted-foreground uppercase tracking-wide">Total acumulado em gastos</p>
                  <p className="text-xl font-bold text-destructive">{fmt(totalAcumulado)}</p>
                </div>
                <TrendingDown className="h-8 w-8 text-muted-foreground/30" />
              </div>
            </CardContent>
          </Card>
        )}

        {/* Lista de ciclos */}
        {isLoading ? (
          <p className="text-sm text-muted-foreground text-center py-8">Carregando histórico...</p>
        ) : ciclos.length === 0 ? (
          <div className="text-center py-12 space-y-2">
            <History className="h-10 w-10 text-muted-foreground/30 mx-auto" />
            <p className="text-sm text-muted-foreground">Nenhum ciclo fechado ainda.</p>
            <p className="text-xs text-muted-foreground">
              Feche o ciclo mensal na página de Gastos para começar o histórico.
            </p>
          </div>
        ) : (
          ciclos.map((ciclo) => (
            <CicloCard
              key={ciclo.id}
              ciclo={ciclo}
              onToggle={() => toggleCiclo(ciclo.id)}
            />
          ))
        )}

        <div className="h-4" />
      </div>
    </div>
  );
}
