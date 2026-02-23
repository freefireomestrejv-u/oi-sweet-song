import { useState, useEffect, useCallback } from "react";
import PremiumLoader from "@/components/PremiumLoader";
import { useAuth } from "@/hooks/useAuth";
import { Navigate, Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import {
  Tooltip, TooltipContent, TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  Collapsible, CollapsibleContent, CollapsibleTrigger,
} from "@/components/ui/collapsible";
import {
  ArrowLeft, RefreshCw, TrendingUp, TrendingDown, DollarSign, Package,
  AlertTriangle, Zap, BarChart3, Receipt, Minus, Info, ChevronDown, ChevronRight, Eye,
} from "lucide-react";
import { toast } from "sonner";
import { formatBRL } from "@/utils/format";

const fmt = formatBRL;

// ── types ──────────────────────────────────────────────────
type ProdutoProjecao = {
  produto_id: string;
  nome: string;
  preco_venda: number;
  preco_custo: number;
  quantidade_max: number;
  insumo_limitante: string | null;
  faturamento_potencial: number;
  custo_total: number;
  lucro_bruto: number;
  tipo: "ficha_tecnica" | "estoque_fixo";
  tem_insumo_sem_controle?: boolean;
  gargalo_estoque_atual?: number;
  gargalo_unidade?: string;
};

type TotaisProjecao = {
  faturamento_total: number;
  custo_total: number;
  lucro_bruto: number;
  imposto_estimado: number;
  gastos_fixos: number;
  gastos_variaveis: number;
  lucro_liquido: number;
};

type ConfigImposto = {
  tipo: string | null;
  percentual: number | null;
  valor_das: number | null;
};

type ProjecaoResult = {
  produtos: ProdutoProjecao[];
  totais: TotaisProjecao;
  config_imposto: ConfigImposto;
};

// ── sub-components ─────────────────────────────────────────
function KpiCard({ icon: Icon, label, value, sub, positive, neutral }: {
  icon: React.ElementType; label: string; value: string; sub?: string; positive?: boolean; neutral?: boolean;
}) {
  const valueColor = neutral ? "text-foreground" : positive ? "text-[hsl(var(--success))]" : "text-destructive";
  return (
    <Card>
      <CardContent className="pt-5 pb-4 px-4">
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1 flex-1 min-w-0">
            <p className="text-xs text-muted-foreground font-medium uppercase tracking-wide">{label}</p>
            <p className={`text-lg font-bold truncate ${valueColor}`}>{value}</p>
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

function LimitacoesBanner() {
  const [open, setOpen] = useState(false);
  return (
    <Collapsible open={open} onOpenChange={setOpen}>
      <div className="rounded-lg border border-border bg-card">
        <CollapsibleTrigger asChild>
          <button className="w-full flex items-center gap-3 px-4 py-3 text-left hover:bg-muted/30 transition-colors">
            <Info className="h-4 w-4 text-primary shrink-0" />
            <span className="text-sm font-medium text-foreground flex-1">Como esta projeção é calculada</span>
            {open ? <ChevronDown className="h-4 w-4 text-muted-foreground" /> : <ChevronRight className="h-4 w-4 text-muted-foreground" />}
          </button>
        </CollapsibleTrigger>
        <CollapsibleContent>
          <div className="px-4 pb-4 space-y-3 text-sm text-muted-foreground border-t pt-3">
            <div className="flex items-start gap-2">
              <span className="text-primary font-bold mt-0.5">1.</span>
              <p><strong className="text-foreground">Capacidade máxima individual:</strong> cada produto é calculado de forma independente. Se dois produtos usam o mesmo insumo, o estoque pode estar sendo contado duas vezes nos totais.</p>
            </div>
            <div className="flex items-start gap-2">
              <span className="text-primary font-bold mt-0.5">2.</span>
              <p><strong className="text-foreground">Insumos sem controle de estoque</strong> são considerados ilimitados — produtos que dependem deles podem ter a capacidade superestimada.</p>
            </div>
            <div className="flex items-start gap-2">
              <span className="text-primary font-bold mt-0.5">3.</span>
              <p><strong className="text-foreground">Sem histórico de vendas:</strong> mostra o potencial máximo com o estoque atual, sem considerar demanda real ou velocidade de giro.</p>
            </div>
            <div className="rounded-md bg-primary/5 border border-primary/20 p-3 mt-2">
              <p className="text-xs text-foreground">
                💡 Para um cálculo que respeita estoque compartilhado entre produtos, use o{" "}
                <Link to="/mix-ideal" className="underline text-primary font-medium">Mix Ideal de Produção</Link>.
              </p>
            </div>
          </div>
        </CollapsibleContent>
      </div>
    </Collapsible>
  );
}

function SimulacaoModal({ totais, config, onClose }: { totais: TotaisProjecao; config: ConfigImposto; onClose: () => void; }) {
  const impostoLabel = config.tipo === "percentual" ? `${config.percentual}% sobre o faturamento` : config.tipo === "fixo" ? "DAS mensal fixo" : "Não configurado";
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/80 backdrop-blur-sm p-4">
      <Card className="w-full max-w-sm shadow-2xl">
        <CardHeader className="pb-3">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-primary/10"><Zap className="h-5 w-5 text-primary" /></div>
            <CardTitle className="text-base">Simulação de Produção Máxima</CardTitle>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-sm text-muted-foreground">Se você produzir e vender <strong>tudo</strong> que seu estoque permite hoje:</p>
          <div className="space-y-3">
            <div className="flex items-center justify-between py-2 border-b">
              <span className="text-sm text-muted-foreground flex items-center gap-1.5"><TrendingUp className="h-3.5 w-3.5" /> Faturamento bruto</span>
              <span className="font-semibold text-foreground">{fmt(totais.faturamento_total)}</span>
            </div>
            <div className="flex items-center justify-between py-2 border-b">
              <span className="text-sm text-muted-foreground flex items-center gap-1.5"><Package className="h-3.5 w-3.5" /> Custo dos insumos</span>
              <span className="font-semibold text-foreground">- {fmt(totais.custo_total)}</span>
            </div>
            <div className="flex items-center justify-between py-2 border-b">
              <span className="text-sm text-muted-foreground flex items-center gap-1.5">
                <Receipt className="h-3.5 w-3.5" /> Imposto estimado
                {config.tipo && <span className="text-xs text-muted-foreground/60">({impostoLabel})</span>}
              </span>
              <span className="font-semibold text-foreground">- {fmt(totais.imposto_estimado)}</span>
            </div>
            <div className="flex items-center justify-between py-2 border-b">
              <span className="text-sm text-muted-foreground flex items-center gap-1.5"><Minus className="h-3.5 w-3.5" /> Gastos fixos + variáveis</span>
              <span className="font-semibold text-foreground">- {fmt(totais.gastos_fixos + totais.gastos_variaveis)}</span>
            </div>
            <div className="flex items-center justify-between py-3 rounded-lg bg-primary/5 px-3">
              <span className="text-sm font-semibold text-foreground flex items-center gap-1.5"><DollarSign className="h-4 w-4 text-primary" /> Lucro líquido estimado</span>
              <span className={`text-lg font-bold ${totais.lucro_liquido >= 0 ? "text-[hsl(var(--success))]" : "text-destructive"}`}>{fmt(totais.lucro_liquido)}</span>
            </div>
          </div>
          <p className="text-xs text-muted-foreground text-center">Simulação com base no estoque atual. Nenhum dado foi alterado.</p>
          <Button className="w-full" onClick={onClose}>Fechar</Button>
        </CardContent>
      </Card>
    </div>
  );
}

// ── main ────────────────────────────────────────────────────
export default function ProjecaoEstoque() {
  const { usuario, loading } = useAuth();
  const [isLoading, setIsLoading] = useState(false);
  const [projecao, setProjecao] = useState<ProjecaoResult | null>(null);
  const [projecaoError, setProjecaoError] = useState<string | null>(null);
  const [showSimulacao, setShowSimulacao] = useState(false);
  const [insumoFlags, setInsumoFlags] = useState<Record<string, boolean>>({});

  const fetchProjecao = useCallback(async () => {
    setIsLoading(true);
    setProjecaoError(null);
    try {
      const { data, error } = await supabase.rpc("get_projecao_por_estoque");
      if (error) throw error;
      const result = data as any;
      if (result?.erro) { toast.error(result.erro); return; }

      const produtos: ProdutoProjecao[] = ((result?.produtos as any[]) ?? [])
        .map((p: any) => ({
          produto_id: p.produto_id,
          nome: p.nome,
          preco_venda: Number(p.preco_venda ?? 0),
          preco_custo: Number(p.preco_custo ?? 0),
          quantidade_max: Number(p.quantidade_max ?? 0),
          insumo_limitante: p.insumo_limitante ?? null,
          faturamento_potencial: Number(p.faturamento_potencial ?? 0),
          custo_total: Number(p.custo_total ?? 0),
          lucro_bruto: Number(p.lucro_bruto ?? 0),
          tipo: (p.tipo === "estoque_fixo" ? "estoque_fixo" : "ficha_tecnica") as any,
        }))
        .sort((a, b) => b.faturamento_potencial - a.faturamento_potencial);

      const totaisRaw = result?.totais ?? {};
      const totais: TotaisProjecao = {
        faturamento_total: Number(totaisRaw.faturamento_total ?? 0),
        custo_total: Number(totaisRaw.custo_total ?? 0),
        lucro_bruto: Number(totaisRaw.lucro_bruto ?? 0),
        imposto_estimado: Number(totaisRaw.imposto_estimado ?? 0),
        gastos_fixos: Number(totaisRaw.gastos_fixos ?? 0),
        gastos_variaveis: Number(totaisRaw.gastos_variaveis ?? 0),
        lucro_liquido: Number(totaisRaw.lucro_liquido ?? 0),
      };

      const cfgRaw = result?.config_imposto ?? {};
      const config_imposto: ConfigImposto = {
        tipo: cfgRaw.tipo ?? null,
        percentual: cfgRaw.percentual != null ? Number(cfgRaw.percentual) : null,
        valor_das: cfgRaw.valor_das != null ? Number(cfgRaw.valor_das) : null,
      };

      setProjecao({ produtos, totais, config_imposto });

      // Check which ficha_tecnica products have insumos with controla_estoque=false
      const fichaIds = produtos.filter(p => p.tipo === "ficha_tecnica").map(p => p.produto_id);
      if (fichaIds.length > 0) {
        const { data: piData } = await supabase
          .from("produto_insumos")
          .select("produto_id, insumo_id, insumos!inner(controla_estoque)")
          .in("produto_id", fichaIds);
        
        const flags: Record<string, boolean> = {};
        ((piData as any[]) ?? []).forEach((row: any) => {
          if (row.insumos?.controla_estoque === false) {
            flags[row.produto_id] = true;
          }
        });
        setInsumoFlags(flags);
      }
    } catch (err: any) {
      toast.error(err.message ?? "Erro ao calcular projeção.");
      setProjecaoError(err.message ?? "Erro ao calcular projeção. Tente novamente.");
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => { fetchProjecao(); }, [fetchProjecao]);

  if (loading) return <div className="min-h-screen flex items-center justify-center bg-background"><PremiumLoader /></div>;
  if (!usuario) return <Navigate to="/login" replace />;

  const totais = projecao?.totais;
  const produtos = projecao?.produtos ?? [];
  const produtosFicha = produtos.filter(p => p.tipo === "ficha_tecnica" && p.insumo_limitante);

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b px-4 py-3 flex items-center gap-3 sticky top-0 bg-background z-10">
        <Link to="/relatorios"><Button variant="ghost" size="icon"><ArrowLeft className="h-4 w-4" /></Button></Link>
        <div className="flex-1 min-w-0">
          <h1 className="text-lg font-bold text-foreground leading-none">Projeção por Estoque</h1>
          <p className="text-xs text-muted-foreground mt-0.5">Potencial de faturamento com estoque atual</p>
        </div>
        <Button variant="ghost" size="icon" onClick={fetchProjecao} disabled={isLoading}>
          <RefreshCw className={`h-4 w-4 ${isLoading ? "animate-spin" : ""}`} />
        </Button>
      </header>

      <div className="max-w-5xl mx-auto p-4 space-y-6">
        {isLoading && !projecao && (
          <div className="flex items-center justify-center py-16">
            <div className="text-center space-y-2">
              <RefreshCw className="h-8 w-8 animate-spin mx-auto text-muted-foreground" />
              <p className="text-sm text-muted-foreground">Calculando projeção...</p>
            </div>
          </div>
        )}

        {!isLoading && projecaoError && !projecao && (
          <Card>
            <CardContent className="py-12">
              <div className="text-center space-y-3">
                <AlertTriangle className="h-8 w-8 mx-auto text-destructive" />
                <p className="text-sm font-medium text-foreground">Erro ao carregar projeção</p>
                <p className="text-xs text-muted-foreground max-w-xs mx-auto">{projecaoError}</p>
                <Button variant="outline" size="sm" className="mt-2" onClick={fetchProjecao}>Tentar novamente</Button>
              </div>
            </CardContent>
          </Card>
        )}

        {projecao && (
          <>
            {/* Banner de limitações */}
            <LimitacoesBanner />

            {/* KPIs */}
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
              <KpiCard icon={TrendingUp} label="Faturamento potencial" value={fmt(totais!.faturamento_total)} sub="Venda máxima do estoque" neutral />
              <KpiCard icon={Package} label="Custo total" value={fmt(totais!.custo_total)} sub="Insumos consumidos" neutral />
              <KpiCard icon={BarChart3} label="Lucro bruto" value={fmt(totais!.lucro_bruto)} sub="Faturamento - Custo" positive={totais!.lucro_bruto >= 0} />
              <KpiCard icon={Receipt} label="Imposto estimado" value={fmt(totais!.imposto_estimado)} sub={projecao.config_imposto.tipo === "percentual" ? `${projecao.config_imposto.percentual}% do fat.` : projecao.config_imposto.tipo === "fixo" ? "DAS fixo mensal" : "Não configurado"} neutral />
              <KpiCard icon={DollarSign} label="Lucro líquido" value={fmt(totais!.lucro_liquido)} sub="Bruto - Imp. - Gastos" positive={totais!.lucro_liquido >= 0} />
            </div>

            {/* Gastos considerados */}
            {(totais!.gastos_fixos > 0 || totais!.gastos_variaveis > 0) && (
              <Card>
                <CardContent className="pt-4 pb-4 px-4">
                  <div className="flex flex-wrap gap-4 text-sm">
                    <div className="flex items-center gap-2 text-muted-foreground"><span className="font-medium text-foreground">Gastos fixos:</span>{fmt(totais!.gastos_fixos)}</div>
                    <div className="flex items-center gap-2 text-muted-foreground"><span className="font-medium text-foreground">Gastos variáveis:</span>{fmt(totais!.gastos_variaveis)}</div>
                    <div className="flex items-center gap-2 text-muted-foreground"><span className="font-medium text-foreground">Total gastos:</span>{fmt(totais!.gastos_fixos + totais!.gastos_variaveis)}</div>
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Botão simulação */}
            <div className="flex justify-end">
              <Button onClick={() => setShowSimulacao(true)} className="gap-2"><Zap className="h-4 w-4" />Simular Produção Máxima</Button>
            </div>

            {/* Gargalos por Produto */}
            {produtosFicha.length > 0 && (
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-base flex items-center gap-2">
                    <AlertTriangle className="h-4 w-4 text-[hsl(var(--warning))]" />
                    Gargalos por Produto
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3 px-4 pb-4">
                  {produtosFicha.map(p => (
                    <div key={p.produto_id} className="flex items-center gap-3 rounded-lg border p-3">
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-foreground truncate">{p.nome}</p>
                        <p className="text-xs text-muted-foreground">
                          Limitado por: <span className="text-[hsl(var(--warning))] font-medium">{p.insumo_limitante}</span>
                        </p>
                      </div>
                      <div className="text-right shrink-0">
                        <p className="text-sm font-bold text-foreground">{p.quantidade_max.toFixed(0)} un.</p>
                        <p className="text-xs text-muted-foreground">capacidade atual</p>
                      </div>
                    </div>
                  ))}
                </CardContent>
              </Card>
            )}

            {/* Tabela por produto */}
            {produtos.length === 0 ? (
              <Card>
                <CardContent className="py-12">
                  <div className="text-center space-y-3">
                    <AlertTriangle className="h-8 w-8 mx-auto text-muted-foreground" />
                    <p className="text-sm font-medium text-foreground">Nenhum produto com ficha técnica</p>
                    <p className="text-xs text-muted-foreground max-w-xs mx-auto">Configure a ficha técnica dos seus produtos no Cardápio para ver a projeção por estoque.</p>
                    <Link to="/cardapio"><Button variant="outline" size="sm" className="mt-2">Ir para Cardápio</Button></Link>
                  </div>
                </CardContent>
              </Card>
            ) : (
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-base flex items-center gap-2 flex-wrap">
                    <BarChart3 className="h-4 w-4 text-primary" />
                    Projeção por Produto
                    <Badge variant="secondary" className="ml-1">{produtos.length}</Badge>
                    <div className="flex items-center gap-2 ml-auto text-xs font-normal">
                      <span className="flex items-center gap-1 text-muted-foreground"><span className="inline-block w-2 h-2 rounded-full bg-primary/50"></span>Ficha técnica</span>
                      <span className="flex items-center gap-1 text-muted-foreground"><span className="inline-block w-2 h-2 rounded-full bg-muted-foreground/40"></span>Preço fixo</span>
                    </div>
                  </CardTitle>
                </CardHeader>
                <CardContent className="px-0 pb-0">
                  <div className="overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead className="pl-6">Produto</TableHead>
                          <TableHead>Limitante / Estoque</TableHead>
                          <TableHead className="text-right">Qtd. máx.</TableHead>
                          <TableHead className="text-right">Faturamento</TableHead>
                          <TableHead className="text-right">Custo</TableHead>
                          <TableHead className="text-right pr-6">Lucro bruto</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {produtos.map((p) => {
                          const hasUncontrolled = insumoFlags[p.produto_id];
                          return (
                            <TableRow key={p.produto_id}>
                              <TableCell className="pl-6">
                                <div className="flex items-start gap-2">
                                  <span className={`mt-1.5 inline-block w-2 h-2 rounded-full shrink-0 ${p.tipo === "ficha_tecnica" ? "bg-primary/50" : "bg-muted-foreground/40"}`} />
                                  <div>
                                    <div className="flex items-center gap-1.5">
                                      <p className="font-medium text-foreground text-sm">{p.nome}</p>
                                      {hasUncontrolled && (
                                        <Tooltip>
                                          <TooltipTrigger asChild>
                                            <Eye className="h-3.5 w-3.5 text-[hsl(var(--warning))] shrink-0 cursor-help" />
                                          </TooltipTrigger>
                                          <TooltipContent side="top" className="max-w-xs">
                                            <p className="text-xs">Este produto usa insumos sem controle de estoque. A capacidade pode estar superestimada, pois esses insumos são tratados como ilimitados.</p>
                                          </TooltipContent>
                                        </Tooltip>
                                      )}
                                    </div>
                                    <p className="text-xs text-muted-foreground">Venda: {fmt(p.preco_venda)} · Custo unit.: {fmt(p.preco_custo)}</p>
                                  </div>
                                </div>
                              </TableCell>
                              <TableCell>
                                {p.tipo === "ficha_tecnica" ? (
                                  p.insumo_limitante ? (
                                    <div className="flex items-center gap-1.5">
                                      <AlertTriangle className="h-3 w-3 text-[hsl(var(--warning))] shrink-0" />
                                      <span className="text-xs text-muted-foreground">{p.insumo_limitante}</span>
                                    </div>
                                  ) : <span className="text-xs text-muted-foreground">—</span>
                                ) : <span className="text-xs text-muted-foreground italic">Estoque disponível</span>}
                              </TableCell>
                              <TableCell className="text-right"><Badge variant="outline" className="font-mono">{p.quantidade_max.toFixed(0)}</Badge></TableCell>
                              <TableCell className="text-right font-medium text-foreground">{fmt(p.faturamento_potencial)}</TableCell>
                              <TableCell className="text-right text-muted-foreground text-sm">{fmt(p.custo_total)}</TableCell>
                              <TableCell className="text-right pr-6">
                                <span className={`font-semibold text-sm ${p.lucro_bruto >= 0 ? "text-[hsl(var(--success))]" : "text-destructive"}`}>{fmt(p.lucro_bruto)}</span>
                              </TableCell>
                            </TableRow>
                          );
                        })}
                      </TableBody>
                    </Table>
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Aviso de imposto ausente */}
            {!projecao.config_imposto.tipo && (
              <div className="rounded-lg border border-[hsl(var(--warning))]/30 bg-[hsl(var(--warning))]/5 p-3 flex items-start gap-2">
                <AlertTriangle className="h-4 w-4 text-[hsl(var(--warning))] shrink-0 mt-0.5" />
                <div className="text-sm">
                  <span className="font-medium text-foreground">Imposto não configurado.</span>{" "}
                  <span className="text-muted-foreground">Configure o tipo de imposto em{" "}
                    <Link to="/gastos-financeiros" className="underline text-primary">Gestão de Gastos → Imposto</Link>{" "}para calcular o lucro líquido corretamente.</span>
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {showSimulacao && projecao && (
        <SimulacaoModal totais={projecao.totais} config={projecao.config_imposto} onClose={() => setShowSimulacao(false)} />
      )}
    </div>
  );
}
