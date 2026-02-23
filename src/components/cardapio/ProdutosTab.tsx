import { useState, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Separator } from "@/components/ui/separator";
import { toast } from "sonner";
import { Plus, Pencil, FlaskConical, TrendingUp, GripVertical } from "lucide-react";
import { formatBRL } from "@/utils/format";
import FichaTecnicaModal, { Ingrediente } from "./FichaTecnicaModal";
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  rectSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";

interface Props {
  estabelecimentoId: string;
  isAdmin: boolean;
}

/* ── Sortable product card wrapper ── */
function SortableProductCard({ id, children }: { id: string; children: React.ReactNode }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id });
  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
    zIndex: isDragging ? 50 : "auto" as const,
  };
  return (
    <div ref={setNodeRef} style={style} {...attributes}>
      <div className="relative">
        <button
          {...listeners}
          className="absolute top-3 right-3 p-1 rounded-lg text-zinc-600 hover:text-zinc-300 cursor-grab active:cursor-grabbing z-10 touch-none"
          aria-label="Arrastar para reordenar"
        >
          <GripVertical className="h-4 w-4" />
        </button>
        {children}
      </div>
    </div>
  );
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
  const [fichaTarget, setFichaTarget] = useState<string | null>(null);
  const [estoqueInicial, setEstoqueInicial] = useState("");

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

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
          nome, categoria_id: categoriaId, preco_custo: custoEfetivo, preco_venda: venda,
          controla_estoque: modoCusto === "manual" ? true : controlaEstoque, estoque_minimo: estoqueMin, modo_custo: modoCusto, setor,
        } as any).eq("id", editId);
        if (error) throw error;
      } else {
        const { data: novoProduto, error } = await supabase.from("produtos").insert({
          nome, categoria_id: categoriaId, preco_custo: custoEfetivo, preco_venda: venda,
          controla_estoque: modoCusto === "manual" ? true : controlaEstoque, estoque_minimo: estoqueMin,
          estabelecimento_id: estabelecimentoId, modo_custo: modoCusto, setor,
        } as any).select().single();
        if (error) throw error;

        if (modoCusto === "insumos" && ingredientesPendentes.length > 0 && novoProduto) {
          const insItems = ingredientesPendentes.filter(i => i.tipo === "insumo");
          const prepItems = ingredientesPendentes.filter(i => i.tipo === "preparo");
          if (insItems.length > 0) {
            const { error: errFicha } = await supabase.from("produto_insumos").insert(
              insItems.map(ing => ({ produto_id: novoProduto.id, insumo_id: ing.ref_id, quantidade_usada: ing.quantidade_usada }))
            );
            if (errFicha) throw errFicha;
          }
          if (prepItems.length > 0) {
            const { error: errPrep } = await supabase.from("produto_preparos" as any).insert(
              prepItems.map(ing => ({ produto_id: novoProduto.id, preparo_id: ing.ref_id, quantidade_usada: ing.quantidade_usada }))
            );
            if (errPrep) throw errPrep;
          }
        }

        // Initialize stock for manual cost products
        if (modoCusto === "manual" && novoProduto) {
          const qtdInicial = parseInt(estoqueInicial, 10) || 0;
          if (qtdInicial > 0) {
            await supabase.from("movimentacoes_estoque").insert({
              produto_id: novoProduto.id,
              tipo: "ajuste",
              quantidade: qtdInicial,
              observacao: "Estoque inicial ao criar produto",
            });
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
    setDialogOpen(false); setEditId(null); setNome(""); setCategoriaId("");
    setPrecoCusto(""); setPrecoVenda(""); setControlaEstoque(false);
    setEstoqueMinimo("0"); setModoCusto("manual"); setSetor("cozinha");
    setCustoInsumos(0); setIngredientesPendentes([]); setEstoqueInicial("");
  };

  const openEdit = (p: typeof produtos[0]) => {
    setEditId(p.id); setNome(p.nome); setCategoriaId(p.categoria_id);
    setPrecoCusto(String(p.preco_custo)); setPrecoVenda(String(p.preco_venda));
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

  const handleDragEnd = useCallback((catProds: typeof produtos) => (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;

    const oldIndex = catProds.findIndex((p) => p.id === active.id);
    const newIndex = catProds.findIndex((p) => p.id === over.id);
    if (oldIndex === -1 || newIndex === -1) return;

    const reordered = arrayMove(catProds, oldIndex, newIndex);
    const updates = reordered.map((p, i) => ({ id: p.id, ordem_exibicao: i + 1 }));
    reorderMutation.mutate(updates);
  }, [reorderMutation]);

  const grouped = categorias
    .filter((cat) => isAdmin || cat.ativo)
    .map((cat) => ({
      ...cat,
      produtos: produtos.filter((p) => p.categoria_id === cat.id && (isAdmin || p.ativo)),
    }));

  if (isLoading) {
    return (
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {[1, 2, 3, 4].map(i => (
          <div key={i} className="h-36 rounded-2xl border border-border bg-card animate-pulse" />
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-8">

      {/* Toolbar */}
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-bold text-foreground">Produtos</h2>
        {isAdmin && (
          <Dialog open={dialogOpen} onOpenChange={(o) => { if (!o) resetForm(); else setDialogOpen(true); }}>
            <DialogTrigger asChild>
              <button className="flex items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-bold text-primary-foreground hover:bg-primary/90 transition-colors">
                <Plus className="h-4 w-4" /> Novo Produto
              </button>
            </DialogTrigger>

            <DialogContent className="max-h-[90vh] overflow-y-auto border-border bg-popover text-popover-foreground sm:rounded-2xl">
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

                <div className="space-y-3">
                  <Label>Como deseja definir o custo?</Label>
                  <RadioGroup value={modoCusto} onValueChange={(v) => setModoCusto(v as "manual" | "insumos")} className="grid grid-cols-2 gap-2">
                    <div className={`flex items-center gap-2 rounded-xl border p-3 cursor-pointer transition-colors ${modoCusto === "manual" ? "border-primary bg-primary/5" : "border-border"}`}>
                      <RadioGroupItem value="manual" id="manual" />
                      <Label htmlFor="manual" className="cursor-pointer font-medium">Custo manual</Label>
                    </div>
                    <div className={`flex items-center gap-2 rounded-xl border p-3 cursor-pointer transition-colors ${modoCusto === "insumos" ? "border-primary bg-primary/5" : "border-border"}`}>
                      <RadioGroupItem value="insumos" id="insumos" />
                      <Label htmlFor="insumos" className="cursor-pointer font-medium">Por insumos</Label>
                    </div>
                  </RadioGroup>
                </div>

                {modoCusto === "manual" && (
                  <div className="space-y-3">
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
                    {!editId && (
                      <div className="space-y-2">
                        <Label>Quantidade em estoque</Label>
                        <Input type="number" min="0" value={estoqueInicial} onChange={(e) => setEstoqueInicial(e.target.value)} placeholder="0" />
                        <p className="text-xs text-muted-foreground">Informe a quantidade disponível atualmente</p>
                      </div>
                    )}
                  </div>
                )}

                {modoCusto === "insumos" && (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between rounded-xl border border-border bg-card p-3">
                      <div>
                        <p className="text-sm font-medium">Ficha Técnica</p>
                        <p className="text-xs text-muted-foreground">
                          {ingredientesPendentes.length > 0 || (editId && custoInsumos > 0)
                            ? `Custo calculado: ${formatBRL(custoAtual)}`
                            : "Nenhum ingrediente adicionado"}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => { setFichaTarget(editId); setFichaOpen(true); }}
                        className="rounded-xl border border-border bg-secondary px-3 py-1.5 text-xs font-bold hover:bg-secondary/80 transition-colors flex items-center gap-1"
                      >
                        <FlaskConical className="h-3.5 w-3.5" />
                        {ingredientesPendentes.length > 0 || (editId && custoInsumos > 0) ? "Editar" : "Gerenciar"}
                      </button>
                    </div>
                    <div className="space-y-2">
                      <Label>Preço Venda (R$)</Label>
                      <Input type="number" step="0.01" min="0" value={precoVenda} onChange={(e) => setPrecoVenda(e.target.value)} required />
                    </div>
                  </div>
                )}

                {precoVenda && custoAtual > 0 && (
                  <div className="rounded-xl border border-border bg-card p-3 text-sm space-y-1">
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Custo</span>
                      <span className="font-medium">{formatBRL(custoAtual)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Lucro estimado</span>
                      <span className={`font-bold ${lucroEstimado >= 0 ? "text-primary" : "text-destructive"}`}>
                        {formatBRL(lucroEstimado)} ({margemEstimada.toFixed(1)}%)
                      </span>
                    </div>
                  </div>
                )}

                <div className="flex items-center justify-between rounded-xl border border-border bg-card p-3">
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

                <button
                  type="submit"
                  disabled={saveMutation.isPending}
                  className="w-full rounded-xl bg-primary py-3 text-sm font-bold text-primary-foreground hover:bg-primary/90 disabled:opacity-50 transition-colors"
                >
                  {saveMutation.isPending ? "Salvando..." : "Salvar"}
                </button>
              </form>
            </DialogContent>
          </Dialog>
        )}
      </div>

      {/* Produtos por categoria */}
      {grouped.map((cat) => (
        <div key={cat.id} className="space-y-3">
          <div className="flex items-center gap-2">
            <h3 className="text-sm font-bold text-muted-foreground uppercase tracking-wider">{cat.nome}</h3>
            {!cat.ativo && <span className="text-xs text-destructive">(inativa)</span>}
          </div>

          {cat.produtos.length === 0 ? (
            <p className="text-xs text-muted-foreground ml-1">Sem produtos nesta categoria.</p>
          ) : (
            <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd(cat.produtos)}>
              <SortableContext items={cat.produtos.map((p) => p.id)} strategy={rectSortingStrategy}>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                  {cat.produtos.map((p) => {
                    const modoP = (p as any).modo_custo ?? "manual";
                    const custoP = modoP === "insumos" ? (custosInsumos[p.id] ?? p.preco_custo) : p.preco_custo;
                    const lucroP = p.preco_venda - custoP;
                    const margemP = custoP > 0 ? ((lucroP / custoP) * 100) : 0;

                    const card = (
                      <div className={`flex flex-col justify-between rounded-2xl border p-4 transition-all ${p.ativo ? "border-border bg-card hover:border-primary/30" : "border-border/50 bg-card/40 opacity-60"}`}>
                        <div className="flex items-start justify-between mb-2 pr-6">
                          <div className="min-w-0 flex-1">
                            <h3 className="font-bold text-foreground truncate" title={p.nome}>{p.nome}</h3>
                            {isAdmin && (
                              <span className={`inline-flex items-center gap-1 text-xs mt-0.5 ${modoP === "insumos" ? "text-indigo-400" : "text-muted-foreground"}`}>
                                {modoP === "insumos" ? <FlaskConical className="h-3 w-3" /> : <Pencil className="h-3 w-3" />}
                                {modoP === "insumos" ? "Insumos" : "Manual"}
                              </span>
                            )}
                          </div>
                        </div>

                        {isAdmin && (
                          <div className="flex items-center gap-1 text-xs text-muted-foreground mb-2">
                            <TrendingUp className="h-3 w-3 shrink-0" />
                            <span className="truncate">C: {formatBRL(Number(custoP))} · Margem: {margemP.toFixed(1)}%</span>
                          </div>
                        )}

                        <div className="flex items-center justify-between border-t border-border/50 pt-3">
                          <span className="text-lg font-bold text-primary whitespace-nowrap">{formatBRL(Number(p.preco_venda))}</span>

                          {isAdmin && (
                            <div className="flex items-center gap-1">
                              {modoP === "insumos" && (
                                <button onClick={() => { setFichaTarget(p.id); setCustoInsumos(custosInsumos[p.id] ?? 0); setFichaOpen(true); }} className="p-1.5 rounded-lg text-indigo-400 hover:bg-secondary transition-colors">
                                  <FlaskConical className="h-3.5 w-3.5" />
                                </button>
                              )}
                              <Switch checked={p.ativo} onCheckedChange={(v) => toggleMutation.mutate({ id: p.id, ativo: v })} />
                              <button onClick={() => openEdit(p)} className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors">
                                <Pencil className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    );

                    return isAdmin ? (
                      <SortableProductCard key={p.id} id={p.id}>
                        {card}
                      </SortableProductCard>
                    ) : (
                      <div key={p.id}>{card}</div>
                    );
                  })}
                </div>
              </SortableContext>
            </DndContext>
          )}
        </div>
      ))}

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