import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Separator } from "@/components/ui/separator";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { Plus, Pencil, ArrowUp, ArrowDown, FlaskConical, TrendingUp } from "lucide-react";
import FichaTecnicaModal, { Ingrediente } from "./FichaTecnicaModal";

interface Props {
  estabelecimentoId: string;
  isAdmin: boolean;
}



export default function ProdutosTab({ estabelecimentoId, isAdmin }: Props) {
  const queryClient = useQueryClient();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [nome, setNome] = useState("");
  const [categoriaId, setCategoriaId] = useState("");
  const [precoCusto, setPrecoCusto] = useState("");
  const [precoVenda, setPrecoVenda] = useState("");
  const [controlaEstoque, setControlaEstoque] = useState(false);
  const [estoqueMinimo, setEstoqueMinimo] = useState("0");
  const [modoCusto, setModoCusto] = useState<"manual" | "insumos">("manual");
  const [setor, setSetor] = useState<string>("cozinha");
  const [custoInsumos, setCustoInsumos] = useState(0);
  const [fichaOpen, setFichaOpen] = useState(false);
  const [ingredientesPendentes, setIngredientesPendentes] = useState<Ingrediente[]>([]);
  const [fichaTarget, setFichaTarget] = useState<string | null>(null); // produtoId for ficha modal

  const { data: categorias = [] } = useQuery({
    queryKey: ["categorias", estabelecimentoId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("categorias")
        .select("*")
        .eq("estabelecimento_id", estabelecimentoId)
        .order("ordem_exibicao");
      if (error) throw error;
      return data;
    },
  });

  const { data: produtos = [], isLoading } = useQuery({
    queryKey: ["produtos", estabelecimentoId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("produtos")
        .select("*, categorias(nome)")
        .eq("estabelecimento_id", estabelecimentoId)
        .order("ordem_exibicao");
      if (error) throw error;
      return data;
    },
  });

  // Custo calculado de insumos para produtos em modo 'insumos'
  const { data: custosInsumos = {} } = useQuery({
    queryKey: ["custos-insumos-produtos", estabelecimentoId],
    enabled: isAdmin,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("produto_insumos")
        .select("produto_id, quantidade_usada, insumos(custo_unitario_atual)")
        .in(
          "produto_id",
          (await supabase.from("produtos").select("id").eq("estabelecimento_id", estabelecimentoId).eq("modo_custo", "insumos").then(r => r.data?.map(p => p.id) ?? []))
        );
      if (error) return {};
      const map: Record<string, number> = {};
      for (const row of (data ?? [])) {
        const custo = ((row.insumos as any)?.custo_unitario_atual ?? 0) * row.quantidade_usada;
        map[row.produto_id] = (map[row.produto_id] ?? 0) + custo;
      }
      return map;
    },
  });

  const saveMutation = useMutation({
    mutationFn: async () => {
      const custoEfetivo = modoCusto === "insumos" ? custoInsumos : parseFloat(precoCusto);
      const venda = parseFloat(precoVenda);
      if (venda < custoEfetivo) throw new Error("Preço de venda não pode ser menor que o custo");
      const estoqueMin = parseInt(estoqueMinimo, 10) || 0;

      if (editId) {
        const { error } = await supabase.from("produtos").update({
          nome,
          categoria_id: categoriaId,
          preco_custo: custoEfetivo,
          preco_venda: venda,
          controla_estoque: controlaEstoque,
          estoque_minimo: estoqueMin,
          modo_custo: modoCusto,
          setor,
        } as any).eq("id", editId);
        if (error) throw error;
      } else {
        const { data: novoProduto, error } = await supabase.from("produtos").insert({
          nome,
          categoria_id: categoriaId,
          preco_custo: custoEfetivo,
          preco_venda: venda,
          controla_estoque: controlaEstoque,
          estoque_minimo: estoqueMin,
          estabelecimento_id: estabelecimentoId,
          modo_custo: modoCusto,
          setor,
        } as any).select().single();
        if (error) throw error;

        // Save ficha técnica for new product with insumos mode
        if (modoCusto === "insumos" && ingredientesPendentes.length > 0 && novoProduto) {
          const insItems = ingredientesPendentes.filter(i => i.tipo === "insumo");
          const prepItems = ingredientesPendentes.filter(i => i.tipo === "preparo");
          if (insItems.length > 0) {
            const { error: errFicha } = await supabase.from("produto_insumos").insert(
              insItems.map(ing => ({
                produto_id: novoProduto.id,
                insumo_id: ing.ref_id,
                quantidade_usada: ing.quantidade_usada,
              }))
            );
            if (errFicha) throw errFicha;
          }
          if (prepItems.length > 0) {
            const { error: errPrep } = await supabase.from("produto_preparos" as any).insert(
              prepItems.map(ing => ({
                produto_id: novoProduto.id,
                preparo_id: ing.ref_id,
                quantidade_usada: ing.quantidade_usada,
              }))
            );
            if (errPrep) throw errPrep;
          }
        }
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["produtos"] });
      queryClient.invalidateQueries({ queryKey: ["custos-insumos-produtos"] });
      toast.success(editId ? "Produto atualizado" : "Produto criado");
      resetForm();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const toggleMutation = useMutation({
    mutationFn: async ({ id, ativo }: { id: string; ativo: boolean }) => {
      const { error } = await supabase.from("produtos").update({ ativo }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["produtos"] }),
    onError: (e: Error) => toast.error(e.message),
  });

  const reorderMutation = useMutation({
    mutationFn: async (updates: { id: string; ordem_exibicao: number }[]) => {
      for (const u of updates) {
        const { error } = await supabase.from("produtos").update({ ordem_exibicao: u.ordem_exibicao }).eq("id", u.id);
        if (error) throw error;
      }
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["produtos"] }),
    onError: (e: Error) => toast.error(e.message),
  });

  const resetForm = () => {
    setDialogOpen(false);
    setEditId(null);
    setNome("");
    setCategoriaId("");
    setPrecoCusto("");
    setPrecoVenda("");
    setControlaEstoque(false);
    setEstoqueMinimo("0");
    setModoCusto("manual");
    setSetor("cozinha");
    setCustoInsumos(0);
    setIngredientesPendentes([]);
  };

  const openEdit = (p: typeof produtos[0]) => {
    setEditId(p.id);
    setNome(p.nome);
    setCategoriaId(p.categoria_id);
    setPrecoCusto(String(p.preco_custo));
    setPrecoVenda(String(p.preco_venda));
    setControlaEstoque((p as any).controla_estoque ?? false);
    setEstoqueMinimo(String((p as any).estoque_minimo ?? 0));
    setModoCusto((p as any).modo_custo ?? "manual");
    setSetor((p as any).setor ?? "cozinha");
    setCustoInsumos(custosInsumos[p.id] ?? 0);
    setDialogOpen(true);
  };

  const custoAtual = modoCusto === "insumos" ? custoInsumos : parseFloat(precoCusto) || 0;
  const vendaNum = parseFloat(precoVenda) || 0;
  const lucroEstimado = vendaNum - custoAtual;
  const margemEstimada = custoAtual > 0 ? (lucroEstimado / custoAtual) * 100 : 0;

  const swapProducts = (catProds: typeof produtos, index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= catProds.length) return;
    const a = catProds[index];
    const b = catProds[target];
    reorderMutation.mutate([
      { id: a.id, ordem_exibicao: b.ordem_exibicao },
      { id: b.id, ordem_exibicao: a.ordem_exibicao },
    ]);
  };

  const grouped = categorias
    .filter((cat) => isAdmin || cat.ativo)
    .map((cat) => ({
      ...cat,
      produtos: produtos.filter((p) => p.categoria_id === cat.id && (isAdmin || p.ativo)),
    }));

  if (isLoading) return <p className="text-muted-foreground py-4">Carregando...</p>;

  return (
    <div className="space-y-4 mt-4">
      <div className="flex justify-between items-center">
        <h2 className="text-lg font-semibold text-foreground">Produtos</h2>
        {isAdmin && (
          <Dialog open={dialogOpen} onOpenChange={(o) => { if (!o) resetForm(); else setDialogOpen(true); }}>
            <DialogTrigger asChild>
              <Button size="sm"><Plus className="h-4 w-4 mr-1" /> Novo</Button>
            </DialogTrigger>
            <DialogContent className="max-h-[90vh] overflow-y-auto">
              <DialogHeader>
                <DialogTitle>{editId ? "Editar Produto" : "Novo Produto"}</DialogTitle>
              </DialogHeader>
              <form onSubmit={(e) => { e.preventDefault(); saveMutation.mutate(); }} className="space-y-4">
                <div className="space-y-2">
                  <Label>Nome</Label>
                  <Input value={nome} onChange={(e) => setNome(e.target.value)} required />
                </div>
                <div className="space-y-2">
                  <Label>Categoria</Label>
                  <Select value={categoriaId} onValueChange={setCategoriaId} required>
                    <SelectTrigger><SelectValue placeholder="Selecione" /></SelectTrigger>
                    <SelectContent>
                      {categorias.filter((c) => c.ativo).map((c) => (
                        <SelectItem key={c.id} value={c.id}>{c.nome}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Setor de Impressão</Label>
                  <Select value={setor} onValueChange={setSetor}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="cozinha">Cozinha</SelectItem>
                      <SelectItem value="bar">Bar</SelectItem>
                      <SelectItem value="geral">Geral</SelectItem>
                    </SelectContent>
                  </Select>
                  <p className="text-xs text-muted-foreground">Para qual setor os pedidos deste produto serão impressos</p>
                </div>

                <Separator />

                {/* Modo custo */}
                <div className="space-y-3">
                  <Label>Como deseja definir o custo?</Label>
                  <RadioGroup value={modoCusto} onValueChange={(v) => setModoCusto(v as "manual" | "insumos")} className="grid grid-cols-2 gap-2">
                    <div className={`flex items-center gap-2 rounded-lg border p-3 cursor-pointer transition-colors ${modoCusto === "manual" ? "border-primary bg-primary/5" : "border-border"}`}>
                      <RadioGroupItem value="manual" id="manual" />
                      <Label htmlFor="manual" className="cursor-pointer font-medium">Custo manual</Label>
                    </div>
                    <div className={`flex items-center gap-2 rounded-lg border p-3 cursor-pointer transition-colors ${modoCusto === "insumos" ? "border-primary bg-primary/5" : "border-border"}`}>
                      <RadioGroupItem value="insumos" id="insumos" />
                      <Label htmlFor="insumos" className="cursor-pointer font-medium">Por insumos</Label>
                    </div>
                  </RadioGroup>
                </div>

                {modoCusto === "manual" && (
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-2">
                      <Label>Preço Custo (R$)</Label>
                      <Input type="number" step="0.01" min="0" value={precoCusto} onChange={(e) => setPrecoCusto(e.target.value)} required />
                    </div>
                    <div className="space-y-2">
                      <Label>Preço Venda (R$)</Label>
                      <Input type="number" step="0.01" min="0" value={precoVenda} onChange={(e) => setPrecoVenda(e.target.value)} required />
                    </div>
                  </div>
                )}

                {modoCusto === "insumos" && (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between rounded-lg border p-3">
                      <div>
                        <p className="text-sm font-medium text-foreground">Ficha Técnica</p>
                        <p className="text-xs text-muted-foreground">
                          {ingredientesPendentes.length > 0 || (editId && custoInsumos > 0)
                            ? `Custo calculado: R$ ${custoAtual.toFixed(2)}`
                            : "Nenhum ingrediente adicionado"}
                        </p>
                      </div>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          setFichaTarget(editId);
                          setFichaOpen(true);
                        }}
                      >
                        <FlaskConical className="h-3.5 w-3.5 mr-1" />
                        {ingredientesPendentes.length > 0 || (editId && custoInsumos > 0) ? "Editar" : "Gerenciar"}
                      </Button>
                    </div>
                    <div className="space-y-2">
                      <Label>Preço Venda (R$)</Label>
                      <Input type="number" step="0.01" min="0" value={precoVenda} onChange={(e) => setPrecoVenda(e.target.value)} required />
                    </div>
                  </div>
                )}

                {/* Lucro preview */}
                {precoVenda && custoAtual > 0 && (
                  <div className="bg-muted rounded-md p-3 text-sm space-y-1">
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Custo</span>
                      <span className="font-medium text-foreground">R$ {custoAtual.toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Lucro estimado</span>
                      <span className={`font-bold ${lucroEstimado >= 0 ? "text-[hsl(142,71%,35%)]" : "text-destructive"}`}>
                        R$ {lucroEstimado.toFixed(2)} ({margemEstimada.toFixed(1)}%)
                      </span>
                    </div>
                  </div>
                )}

                {/* Stock control */}
                <div className="flex items-center justify-between rounded-md border p-3">
                  <div>
                    <Label className="text-sm font-medium">Controle de Estoque</Label>
                    <p className="text-xs text-muted-foreground">Débita estoque ao fechar comanda</p>
                  </div>
                  <Switch checked={controlaEstoque} onCheckedChange={setControlaEstoque} />
                </div>
                {controlaEstoque && (
                  <div className="space-y-2">
                    <Label>Estoque Mínimo</Label>
                    <Input type="number" min="0" value={estoqueMinimo} onChange={(e) => setEstoqueMinimo(e.target.value)} placeholder="0" />
                    <p className="text-xs text-muted-foreground">Alerta visual quando estoque ≤ este valor</p>
                  </div>
                )}

                <Button type="submit" disabled={saveMutation.isPending} className="w-full">
                  {saveMutation.isPending ? "Salvando..." : "Salvar"}
                </Button>
              </form>
            </DialogContent>
          </Dialog>
        )}
      </div>

      {grouped.map((cat) => (
        <div key={cat.id}>
          <h3 className="font-semibold text-foreground text-sm mb-2 flex items-center gap-2">
            {cat.nome}
            {!cat.ativo && <span className="text-xs text-destructive">(inativa)</span>}
          </h3>
          {cat.produtos.length === 0 ? (
            <p className="text-xs text-muted-foreground ml-2 mb-3">Sem produtos nesta categoria.</p>
          ) : (
            <div className="space-y-2 mb-4">
              {cat.produtos.map((p, idx) => {
                const modoP = (p as any).modo_custo ?? "manual";
                const custoP = modoP === "insumos" ? (custosInsumos[p.id] ?? p.preco_custo) : p.preco_custo;
                const lucroP = p.preco_venda - custoP;
                const margemP = custoP > 0 ? ((lucroP / custoP) * 100) : 0;
                return (
                  <Card key={p.id}>
                    <CardContent className="flex items-center gap-2 py-3 px-4">
                      <div className="flex flex-col gap-0.5 min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="font-medium text-foreground break-words">{p.nome}</span>
                          {isAdmin && modoP === "insumos" && (
                            <Badge variant="outline" className="text-xs h-4 px-1 text-primary border-primary/30 shrink-0">
                              <FlaskConical className="h-2.5 w-2.5 mr-0.5" />Insumos
                            </Badge>
                          )}
                        </div>
                        {isAdmin && (
                          <span className="text-xs text-muted-foreground flex items-center gap-1 flex-wrap">
                            <TrendingUp className="h-3 w-3 shrink-0" />
                            C: R${Number(custoP).toFixed(2)} · V: R${Number(p.preco_venda).toFixed(2)} · Lucro: R${lucroP.toFixed(2)} ({margemP.toFixed(1)}%)
                          </span>
                        )}
                        {!isAdmin && (
                          <span className="text-xs text-muted-foreground">R${Number(p.preco_venda).toFixed(2)}</span>
                        )}
                      </div>
                      {isAdmin && (
                        <div className="flex items-center gap-1 shrink-0">
                          <Button variant="ghost" size="icon" disabled={idx === 0 || reorderMutation.isPending} onClick={() => swapProducts(cat.produtos, idx, -1)}>
                            <ArrowUp className="h-4 w-4" />
                          </Button>
                          <Button variant="ghost" size="icon" disabled={idx === cat.produtos.length - 1 || reorderMutation.isPending} onClick={() => swapProducts(cat.produtos, idx, 1)}>
                            <ArrowDown className="h-4 w-4" />
                          </Button>
                          {modoP === "insumos" && (
                            <Button variant="ghost" size="icon" title="Ficha técnica" onClick={() => { setFichaTarget(p.id); setCustoInsumos(custosInsumos[p.id] ?? 0); setFichaOpen(true); }}>
                              <FlaskConical className="h-4 w-4 text-primary" />
                            </Button>
                          )}
                          <Switch checked={p.ativo} onCheckedChange={(v) => toggleMutation.mutate({ id: p.id, ativo: v })} />
                          <Button variant="ghost" size="icon" onClick={() => openEdit(p)}>
                            <Pencil className="h-4 w-4" />
                          </Button>
                        </div>
                      )}
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      ))}

      {/* Ficha técnica modal (standalone, for editing from product list) */}
      <FichaTecnicaModal
        open={fichaOpen}
        onOpenChange={(o) => { setFichaOpen(o); if (!o) { setFichaTarget(null); queryClient.invalidateQueries({ queryKey: ["custos-insumos-produtos"] }); } }}
        produtoId={fichaTarget}
        estabelecimentoId={estabelecimentoId}
        precoVenda={vendaNum}
        onCustoChange={(c) => setCustoInsumos(c)}
        ingredientesIniciais={ingredientesPendentes}
        onIngredientesChange={setIngredientesPendentes}
      />
    </div>
  );
}
