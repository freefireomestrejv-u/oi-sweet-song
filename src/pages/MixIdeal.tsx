import { useState, useEffect, useCallback } from "react";
import PremiumLoader from "@/components/PremiumLoader";
import { useAuth } from "@/hooks/useAuth";
import { Navigate, Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import {
  ArrowLeft, RefreshCw, TrendingUp, DollarSign, Package,
  AlertTriangle, BarChart3, Receipt, Download, Sparkles, Info,
} from "lucide-react";
import { toast } from "sonner";
import { formatBRL } from "@/utils/format";

const fmt = formatBRL;

type ProdutoOption = { id: string; nome: string; preco_venda: number; preco_custo: number };

type MixProduto = {
  produto_id: string;
  nome: string;
  preco_venda: number;
  preco_custo: number;
  quantidade_sugerida: number;
  faturamento_potencial: number;
  custo_total: number;
  lucro_bruto: number;
  insumo_limitante: string | null;
};

type MixTotais = {
  faturamento_total: number;
  custo_total: number;
  lucro_bruto: number;
  imposto_estimado: number;
  gastos_fixos: number;
  gastos_variaveis: number;
  lucro_liquido: number;
};

type MixResult = {
  produtos: MixProduto[];
  totais: MixTotais;
  aviso?: string;
  error?: string;
};

function KpiCard({ icon: Icon, label, value, positive, neutral }: {
  icon: React.ElementType; label: string; value: string; positive?: boolean; neutral?: boolean;
}) {
  const c = neutral ? "text-foreground" : positive ? "text-[hsl(var(--success))]" : "text-destructive";
  return (
    <Card>
      <CardContent className="pt-5 pb-4 px-4">
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1 flex-1 min-w-0">
            <p className="text-xs text-muted-foreground font-medium uppercase tracking-wide">{label}</p>
            <p className={`text-lg font-bold truncate ${c}`}>{value}</p>
          </div>
          <div className="p-2 rounded-lg bg-muted shrink-0"><Icon className="h-4 w-4 text-muted-foreground" /></div>
        </div>
      </CardContent>
    </Card>
  );
}

export default function MixIdeal() {
  const { usuario, loading } = useAuth();

  // Available products for selection
  const [availableProducts, setAvailableProducts] = useState<ProdutoOption[]>([]);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [minQuantities, setMinQuantities] = useState<Record<string, number>>({});
  const [loadingProducts, setLoadingProducts] = useState(true);

  // Result
  const [isCalculating, setIsCalculating] = useState(false);
  const [result, setResult] = useState<MixResult | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Fetch available products
  useEffect(() => {
    (async () => {
      const { data } = await supabase
        .from("produtos")
        .select("id, nome, preco_venda, preco_custo, ativo")
        .eq("ativo", true)
        .order("nome");

      // Filter to those with ficha técnica
      const ids = (data ?? []).map(p => p.id);
      if (ids.length === 0) { setLoadingProducts(false); return; }

      const [piRes, ppRes] = await Promise.all([
        supabase.from("produto_insumos").select("produto_id").in("produto_id", ids),
        supabase.from("produto_preparos").select("produto_id").in("produto_id", ids),
      ]);

      const withFicha = new Set<string>();
      (piRes.data ?? []).forEach(r => withFicha.add(r.produto_id));
      (ppRes.data ?? []).forEach(r => withFicha.add(r.produto_id));

      const filtered = (data ?? []).filter(p => withFicha.has(p.id)).map(p => ({
        id: p.id,
        nome: p.nome,
        preco_venda: Number(p.preco_venda),
        preco_custo: Number(p.preco_custo),
      }));

      setAvailableProducts(filtered);
      setSelectedIds(new Set(filtered.map(p => p.id)));
      setLoadingProducts(false);
    })();
  }, []);

  const toggleProduct = (id: string) => {
    setSelectedIds(prev => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  };

  const toggleAll = () => {
    if (selectedIds.size === availableProducts.length) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(availableProducts.map(p => p.id)));
    }
  };

  const calcular = useCallback(async () => {
    setIsCalculating(true);
    setErrorMsg(null);
    setResult(null);
    try {
      const ids = [...selectedIds];
      if (ids.length === 0) { toast.error("Selecione ao menos um produto."); return; }

      const mins: Record<string, number> = {};
      for (const [k, v] of Object.entries(minQuantities)) {
        if (v > 0 && selectedIds.has(k)) mins[k] = v;
      }

      const { data, error } = await supabase.functions.invoke("calcular-mix-ideal", {
        body: { produto_ids: ids, quantidades_minimas: mins },
      });

      console.log("Mix ideal response:", { data, error });

      if (error) throw error;
      if (!data) { setErrorMsg("Resposta vazia do servidor."); return; }
      if (data?.error) { setErrorMsg(data.error); return; }
      if (data?.aviso) { setErrorMsg(data.aviso); return; }
      if (!data?.produtos || data.produtos.length === 0) {
        setErrorMsg("Nenhum produto pode ser produzido com o estoque atual. Verifique se os insumos com controle de estoque possuem saldo.");
        return;
      }

      setResult({
        produtos: (data.produtos ?? []).map((p: any) => ({
          produto_id: p.produto_id,
          nome: p.nome,
          preco_venda: Number(p.preco_venda),
          preco_custo: Number(p.preco_custo),
          quantidade_sugerida: Number(p.quantidade_sugerida),
          faturamento_potencial: Number(p.faturamento_potencial),
          custo_total: Number(p.custo_total),
          lucro_bruto: Number(p.lucro_bruto),
          insumo_limitante: p.insumo_limitante ?? null,
        })),
        totais: {
          faturamento_total: Number(data.totais?.faturamento_total ?? 0),
          custo_total: Number(data.totais?.custo_total ?? 0),
          lucro_bruto: Number(data.totais?.lucro_bruto ?? 0),
          imposto_estimado: Number(data.totais?.imposto_estimado ?? 0),
          gastos_fixos: Number(data.totais?.gastos_fixos ?? 0),
          gastos_variaveis: Number(data.totais?.gastos_variaveis ?? 0),
          lucro_liquido: Number(data.totais?.lucro_liquido ?? 0),
        },
      });
    } catch (err: any) {
      const msg = err?.message ?? "";
      if (msg.includes("FunctionsFetchError") || msg.includes("Failed to fetch")) {
        setErrorMsg("Erro de conexão ao calcular o mix ideal. Verifique sua internet e tente novamente.");
      } else if (msg.includes("non-2xx")) {
        setErrorMsg("O servidor retornou um erro ao calcular o mix. Tente novamente em alguns instantes.");
      } else {
        setErrorMsg(msg || "Erro inesperado ao calcular mix ideal. Tente novamente.");
      }
    } finally {
      setIsCalculating(false);
    }
  }, [selectedIds, minQuantities]);

  const exportCSV = () => {
    if (!result?.produtos.length) return;
    const header = "Produto,Quantidade Sugerida,Faturamento,Custo,Lucro Bruto,Insumo Limitante";
    const rows = result.produtos.map(p =>
      `"${p.nome}",${p.quantidade_sugerida},${p.faturamento_potencial.toFixed(2)},${p.custo_total.toFixed(2)},${p.lucro_bruto.toFixed(2)},"${p.insumo_limitante ?? ""}"`
    );
    const csv = [header, ...rows].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `mix-ideal-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (loading) return <div className="min-h-screen flex items-center justify-center bg-background"><PremiumLoader /></div>;
  if (!usuario) return <Navigate to="/login" replace />;

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b px-4 py-3 flex items-center gap-3 sticky top-0 bg-background z-10">
        <Link to="/relatorios"><Button variant="ghost" size="icon"><ArrowLeft className="h-4 w-4" /></Button></Link>
        <div className="flex-1 min-w-0">
          <h1 className="text-lg font-bold text-foreground leading-none flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-primary" /> Mix Ideal de Produção
          </h1>
          <p className="text-xs text-muted-foreground mt-0.5">Otimize o lucro respeitando estoque compartilhado</p>
        </div>
      </header>

      <div className="max-w-5xl mx-auto p-4 space-y-6">

        {/* Aviso fixo */}
        <div className="rounded-lg border border-border bg-card p-3 flex items-start gap-2">
          <Info className="h-4 w-4 text-primary shrink-0 mt-0.5" />
          <p className="text-xs text-muted-foreground">
            Este mix representa o cenário ótimo se você produzir apenas esses produtos. Na prática, a demanda também influencia o que vale a pena produzir.
          </p>
        </div>

        {/* Seleção de produtos */}
        {loadingProducts ? (
          <div className="flex items-center justify-center py-12">
            <RefreshCw className="h-6 w-6 animate-spin text-muted-foreground" />
          </div>
        ) : availableProducts.length === 0 ? (
          <Card>
            <CardContent className="py-12">
              <div className="text-center space-y-3">
                <AlertTriangle className="h-8 w-8 mx-auto text-muted-foreground" />
                <p className="text-sm font-medium text-foreground">Nenhum produto com ficha técnica</p>
                <p className="text-xs text-muted-foreground max-w-xs mx-auto">Configure a ficha técnica dos seus produtos no Cardápio primeiro.</p>
                <Link to="/cardapio"><Button variant="outline" size="sm" className="mt-2">Ir para Cardápio</Button></Link>
              </div>
            </CardContent>
          </Card>
        ) : (
          <>
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base flex items-center gap-2">
                  <Package className="h-4 w-4 text-primary" />
                  Produtos para o Cálculo
                  <Badge variant="secondary" className="ml-1">{selectedIds.size}/{availableProducts.length}</Badge>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex items-center gap-2 mb-2">
                  <Checkbox
                    checked={selectedIds.size === availableProducts.length}
                    onCheckedChange={toggleAll}
                    id="select-all"
                  />
                  <label htmlFor="select-all" className="text-sm text-muted-foreground cursor-pointer">Selecionar todos</label>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-64 overflow-y-auto pr-1">
                  {availableProducts.map(p => (
                    <div key={p.id} className="flex items-center gap-3 rounded-md border p-2.5">
                      <Checkbox
                        checked={selectedIds.has(p.id)}
                        onCheckedChange={() => toggleProduct(p.id)}
                        id={`prod-${p.id}`}
                      />
                      <label htmlFor={`prod-${p.id}`} className="flex-1 min-w-0 cursor-pointer">
                        <p className="text-sm font-medium text-foreground truncate">{p.nome}</p>
                        <p className="text-xs text-muted-foreground">Lucro unit.: {fmt(p.preco_venda - p.preco_custo)}</p>
                      </label>
                      <Input
                        type="number"
                        min={0}
                        placeholder="Mín."
                        className="w-16 h-7 text-xs text-center"
                        value={minQuantities[p.id] ?? ""}
                        onChange={e => setMinQuantities(prev => ({ ...prev, [p.id]: Number(e.target.value) || 0 }))}
                      />
                    </div>
                  ))}
                </div>
                <Button className="w-full gap-2" onClick={calcular} disabled={isCalculating || selectedIds.size === 0}>
                  {isCalculating ? <><RefreshCw className="h-4 w-4 animate-spin" />Calculando...</> : <><Sparkles className="h-4 w-4" />Calcular Mix Ideal</>}
                </Button>
              </CardContent>
            </Card>

            {/* Error state */}
            {errorMsg && (
              <Card>
                <CardContent className="py-8">
                  <div className="text-center space-y-2">
                    <AlertTriangle className="h-8 w-8 mx-auto text-[hsl(var(--warning))]" />
                    <p className="text-sm font-medium text-foreground">Atenção</p>
                    <p className="text-xs text-muted-foreground max-w-sm mx-auto">{errorMsg}</p>
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Results */}
            {result && result.produtos.length > 0 && (
              <>
                {/* KPIs */}
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
                  <KpiCard icon={TrendingUp} label="Faturamento total" value={fmt(result.totais.faturamento_total)} neutral />
                  <KpiCard icon={Package} label="Custo total" value={fmt(result.totais.custo_total)} neutral />
                  <KpiCard icon={BarChart3} label="Lucro bruto" value={fmt(result.totais.lucro_bruto)} positive={result.totais.lucro_bruto >= 0} />
                  <KpiCard icon={DollarSign} label="Lucro líquido" value={fmt(result.totais.lucro_liquido)} positive={result.totais.lucro_liquido >= 0} />
                </div>

                {/* Gastos/imposto detail */}
                {(result.totais.imposto_estimado > 0 || result.totais.gastos_fixos > 0 || result.totais.gastos_variaveis > 0) && (
                  <Card>
                    <CardContent className="pt-4 pb-4 px-4">
                      <div className="flex flex-wrap gap-4 text-sm">
                        {result.totais.imposto_estimado > 0 && (
                          <div className="flex items-center gap-2 text-muted-foreground"><Receipt className="h-3.5 w-3.5" /><span className="font-medium text-foreground">Imposto:</span>{fmt(result.totais.imposto_estimado)}</div>
                        )}
                        {result.totais.gastos_fixos > 0 && (
                          <div className="flex items-center gap-2 text-muted-foreground"><span className="font-medium text-foreground">Fixos:</span>{fmt(result.totais.gastos_fixos)}</div>
                        )}
                        {result.totais.gastos_variaveis > 0 && (
                          <div className="flex items-center gap-2 text-muted-foreground"><span className="font-medium text-foreground">Variáveis:</span>{fmt(result.totais.gastos_variaveis)}</div>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                )}

                {/* Table */}
                <Card>
                  <CardHeader className="pb-3">
                    <CardTitle className="text-base flex items-center gap-2">
                      <Sparkles className="h-4 w-4 text-primary" />
                      Mix Sugerido
                      <Badge variant="secondary" className="ml-1">{result.produtos.length}</Badge>
                      <Button variant="outline" size="sm" className="ml-auto gap-1.5" onClick={exportCSV}>
                        <Download className="h-3.5 w-3.5" /> CSV
                      </Button>
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="px-0 pb-0">
                    <div className="overflow-x-auto">
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead className="pl-6">Produto</TableHead>
                            <TableHead className="text-right">Qtd. sugerida</TableHead>
                            <TableHead className="text-right">Faturamento</TableHead>
                            <TableHead className="text-right">Lucro bruto</TableHead>
                            <TableHead className="pr-6">Limitante</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {result.produtos.map(p => (
                            <TableRow key={p.produto_id}>
                              <TableCell className="pl-6">
                                <p className="font-medium text-foreground text-sm">{p.nome}</p>
                                <p className="text-xs text-muted-foreground">Venda: {fmt(p.preco_venda)} · Custo: {fmt(p.preco_custo)}</p>
                              </TableCell>
                              <TableCell className="text-right"><Badge variant="outline" className="font-mono">{p.quantidade_sugerida}</Badge></TableCell>
                              <TableCell className="text-right font-medium text-foreground">{fmt(p.faturamento_potencial)}</TableCell>
                              <TableCell className="text-right">
                                <span className={`font-semibold text-sm ${p.lucro_bruto >= 0 ? "text-[hsl(var(--success))]" : "text-destructive"}`}>{fmt(p.lucro_bruto)}</span>
                              </TableCell>
                              <TableCell className="pr-6">
                                {p.insumo_limitante ? (
                                  <div className="flex items-center gap-1.5">
                                    <AlertTriangle className="h-3 w-3 text-[hsl(var(--warning))] shrink-0" />
                                    <span className="text-xs text-muted-foreground">{p.insumo_limitante}</span>
                                  </div>
                                ) : <span className="text-xs text-muted-foreground">—</span>}
                              </TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </div>
                  </CardContent>
                </Card>
              </>
            )}
          </>
        )}
      </div>
    </div>
  );
}
