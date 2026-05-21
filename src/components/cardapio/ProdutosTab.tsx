import { useState, useCallback, useMemo, memo } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useLimitePlano } from "@/hooks/useLimitePlano";
import { usePlano } from "@/hooks/usePlano";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Input } from "@/components/ui/input";
import { CurrencyInput } from "@/components/ui/currency-input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Separator } from "@/components/ui/separator";
import { toast } from "sonner";
import { Plus, Pencil, FlaskConical, TrendingUp, GripVertical, Trash2, Lock, Sparkles, AlertTriangle, RotateCcw, EyeOff, ChevronDown } from "lucide-react";
import { AlertDialog, AlertDialogContent, AlertDialogHeader, AlertDialogTitle, AlertDialogDescription, AlertDialogFooter, AlertDialogAction, AlertDialogCancel } from "@/components/ui/alert-dialog";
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

/* ── Memoized Product Card ── */
interface ProductCardProps {
  produto: any;
  isAdmin: boolean;
  isInactive?: boolean;
  podeUsarInsumos: boolean;
  custosInsumos: Record<string, number>;
  onEdit: (p: any) => void;
  onDelete: (id: string) => void;
  onToggle: (id: string, ativo: boolean) => void;
  onReactivate: (id: string) => void;
  onFichaOpen: (id: string, custo: number) => void;
}

const ProductCard = memo(function ProductCard({
  produto: p, isAdmin, isInactive = false, podeUsarInsumos,
  custosInsumos, onEdit, onDelete, onToggle, onReactivate, onFichaOpen,
}: ProductCardProps) {
  // Compute derived values inside the card to avoid parent re-render triggers
  const modoP = (p as any).modo_custo ?? "manual";
  const custoP = modoP === "insumos" ? (custosInsumos[p.id] ?? p.preco_custo) : p.preco_custo;
  const lucroP = p.preco_venda - custoP;
  const margemP = custoP > 0 ? ((lucroP / custoP) * 100) : 0;

  return (
    <div className={`flex flex-col justify-between rounded-2xl border p-4 transition-all ${
      isInactive
        ? "border-border/40 bg-card/30 opacity-70"
        : p.ativo ? "border-border bg-card hover:border-primary/30" : "border-border/50 bg-card/40 opacity-60"
    }`}>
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
          <span className="truncate">Custo: {formatBRL(Number(custoP))} · Lucro: {formatBRL(lucroP)}</span>
        </div>
      )}

      <div className="flex items-center justify-between border-t border-border/50 pt-3">
        <span className="text-lg font-bold text-primary whitespace-nowrap">{formatBRL(Number(p.preco_venda))}</span>

        {isAdmin && !isInactive && (
          <div className="flex items-center gap-1">
            {modoP === "insumos" && podeUsarInsumos && (
              <button onClick={() => onFichaOpen(p.id, custosInsumos[p.id] ?? 0)} className="p-1.5 rounded-lg text-indigo-400 hover:bg-secondary transition-colors">
                <FlaskConical className="h-3.5 w-3.5" />
              </button>
            )}
            {modoP === "insumos" && !podeUsarInsumos && (
              <button onClick={() => toast.error("Ficha técnica por insumos não está disponível no seu plano.", { duration: 4000 })} className="p-1.5 rounded-lg text-muted-foreground hover:bg-secondary transition-colors">
                <Lock className="h-3.5 w-3.5" />
              </button>
            )}
            <button onClick={() => onEdit(p)} className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors">
              <Pencil className="h-3.5 w-3.5" />
            </button>
            <button onClick={() => onDelete(p.id)} className="p-1.5 rounded-lg text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors">
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {isAdmin && isInactive && (
          <div className="flex items-center gap-1">
            <button
              onClick={() => onReactivate(p.id)}
              className="flex items-center gap-1.5 rounded-xl border border-primary/30 bg-primary/10 px-3 py-1.5 text-xs font-bold text-primary hover:bg-primary/20 transition-colors"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reativar
            </button>
            <button onClick={() => onEdit(p)} className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors">
              <Pencil className="h-3.5 w-3.5" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
});

/* ── Sortable product card wrapper ── */
const SortableProductCard = memo(function SortableProductCard({ id, children }: { id: string; children: React.ReactNode }) {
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
          className="absolute top-3 right-3 p-1 rounded-lg text-muted-foreground hover:text-foreground cursor-grab active:cursor-grabbing z-10 touch-none"
          aria-label="Arrastar para reordenar"
        >
          <GripVertical className="h-4 w-4" />
        </button>
        {children}
      </div>
    </div>
  );
});

/* ── Collapsible Inactive Products Card ── */
function InativosCollapsible({ inativos, cardProps }: { inativos: any[]; cardProps: any }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="rounded-2xl border border-border/50 bg-card/30 overflow-hidden">
      <button
        onClick={() => setOpen((v) => !v)}
        className="w-full flex items-center gap-3 px-5 py-4 text-left hover:bg-muted/30 transition-colors"
      >
        <EyeOff className="h-4 w-4 text-muted-foreground shrink-0" />
        <span className="text-sm font-bold text-muted-foreground uppercase tracking-wider flex-1">
          Produtos Inativos
        </span>
        <span className="text-xs text-muted-foreground">{inativos.length}</span>
        <ChevronDown className={`h-4 w-4 text-muted-foreground transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      {open && (
        <div className="px-5 pb-5 space-y-3">
          <p className="text-xs text-muted-foreground">
            Produtos desativados que já foram usados em comandas. Não aparecem no cardápio nem ao criar comandas.
          </p>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {inativos.map((p) => (
              <div key={p.id}><ProductCard produto={p} isInactive {...cardProps} /></div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export default function ProdutosTab({ estabelecimentoId, isAdmin }: Props) {
  const queryClient = useQueryClient();
  const { podeCriar, getLimiteValor } = useLimitePlano();
  const { temAcesso } = usePlano();
  const podeUsarInsumos = temAcesso("insumos");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [nome, setNome] = useState("");
  const [categoriaId, setCategoriaId] = useState("");
  const [precoCusto, setPrecoCusto] = useState(0);
  const [precoVenda, setPrecoVenda] = useState(0);
  const [controlaEstoque, setControlaEstoque] = useState(false);
  const [estoqueMinimo, setEstoqueMinimo] = useState("0");
  const [modoCusto, setModoCusto] = useState<"manual" | "insumos">("manual");
  const [setor, setSetor] = useState<string>("cozinha");
  const [custoInsumos, setCustoInsumos] = useState(0);
  const [fichaOpen, setFichaOpen] = useState(false);
  const [ingredientesPendentes, setIngredientesPendentes] = useState<Ingrediente[]>([]);
  const [fichaTarget, setFichaTarget] = useState<string | null>(null);
  const [estoqueInicial, setEstoqueInicial] = useState("");
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);
  const [deactivateModalId, setDeactivateModalId] = useState<string | null>(null);
  const [limiteModalOpen, setLimiteModalOpen] = useState(false);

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

  // Fetch which products have been used in comandas (for delete vs deactivate logic)
  const { data: produtosComComanda = new Set<string>() } = useQuery({
    queryKey: ["produtos-com-comanda", estabelecimentoId, produtos.map(p => p.id).join(",")],
    enabled: isAdmin && produtos.length > 0,
    queryFn: async () => {
      const prodIds = produtos.map(p => p.id);
      if (prodIds.length === 0) return new Set<string>();
      const { data } = await supabase
        .from("comanda_itens")
        .select("produto_id")
        .in("produto_id", prodIds);
      return new Set((data ?? []).map((d: any) => d.produto_id));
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
      if (!nome.trim()) throw new Error("Informe o nome do produto");
      if (!categoriaId) throw new Error("Selecione uma categoria antes de salvar");
      const custoEfetivo = modoCusto === "insumos" ? custoInsumos : precoCusto;
      const venda = precoVenda;
      if (modoCusto === "manual" && (!custoEfetivo || custoEfetivo <= 0)) throw new Error("Informe o preço de custo");
      if (!venda || venda <= 0) throw new Error("Informe o preço de venda");
      if (venda < custoEfetivo) throw new Error("Preço de venda não pode ser menor que o custo");
      if (!editId && !podeCriar("max_produtos", produtos.filter(p => p.ativo).length)) throw new Error("Limite de produtos do seu plano atingido. Desative produtos existentes ou faça upgrade.");
      const estoqueMin = parseInt(estoqueMinimo, 10) || 0;

      if (editId) {
        const { error } = await supabase.from("produtos").update({
          nome, categoria_id: categoriaId, preco_custo: custoEfetivo, preco_venda: venda,
          controla_estoque: true, estoque_minimo: estoqueMin, modo_custo: modoCusto, setor,
        } as any).eq("id", editId);
        if (error) throw error;
      } else {
        const { data: novoProduto, error } = await supabase.from("produtos").insert({
          nome, categoria_id: categoriaId, preco_custo: custoEfetivo, preco_venda: venda,
          controla_estoque: true, estoque_minimo: estoqueMin,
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
      queryClient.invalidateQueries({ queryKey: ["uso-plano"] });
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
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["produtos"] }); queryClient.invalidateQueries({ queryKey: ["uso-plano"] }); },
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

  // Hard delete — only for products NOT used in comandas
  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      await supabase.from("produto_insumos").delete().eq("produto_id", id);
      await supabase.from("produto_preparos" as any).delete().eq("produto_id", id);
      await supabase.from("estoque").delete().eq("produto_id", id);
      await supabase.from("movimentacoes_estoque").delete().eq("produto_id", id);
      const { error } = await supabase.from("produtos").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["produtos"] });
      queryClient.invalidateQueries({ queryKey: ["custos-insumos-produtos"] });
      queryClient.invalidateQueries({ queryKey: ["produtos-com-comanda"] });
      queryClient.invalidateQueries({ queryKey: ["uso-plano"] });
      toast.success("Produto excluído");
      setDeleteConfirmId(null);
    },
    onError: (e: Error) => toast.error(e.message),
  });

  // Soft delete (deactivate) — for products used in comandas
  const deactivateMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("produtos").update({ ativo: false }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["produtos"] });
      queryClient.invalidateQueries({ queryKey: ["uso-plano"] });
      toast.success("Produto desativado do cardápio");
      setDeactivateModalId(null);
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const resetForm = () => {
    setDialogOpen(false); setEditId(null); setNome(""); setCategoriaId("");
    setPrecoCusto(0); setPrecoVenda(0); setControlaEstoque(false);
    setEstoqueMinimo("0"); setModoCusto("manual"); setSetor("cozinha");
    setCustoInsumos(0); setIngredientesPendentes([]); setEstoqueInicial("");
  };

  const openEdit = (p: typeof produtos[0]) => {
    setEditId(p.id); setNome(p.nome); setCategoriaId(p.categoria_id);
    setPrecoCusto(p.preco_custo); setPrecoVenda(p.preco_venda);
    setControlaEstoque((p as any).controla_estoque ?? false);
    setEstoqueMinimo(String((p as any).estoque_minimo ?? 0));
    setModoCusto(!podeUsarInsumos ? "manual" : ((p as any).modo_custo ?? "manual"));
    setSetor((p as any).setor ?? "cozinha");
    setCustoInsumos(custosInsumos[p.id] ?? 0);
    setDialogOpen(true);
  };

  const handleDeleteClick = (produtoId: string) => {
    if (produtosComComanda.has(produtoId)) {
      setDeactivateModalId(produtoId);
    } else {
      setDeleteConfirmId(produtoId);
    }
  };

  const handleReactivate = useCallback((produtoId: string) => {
    const ativos = produtos.filter(p => p.ativo).length;
    const limite = getLimiteValor("max_produtos");
    if (limite !== undefined && ativos >= limite) {
      toast.error(`Você atingiu o limite de ${limite} produtos ativos do seu plano. Desative outro produto antes de reativar este.`, { duration: 6000 });
      return;
    }
    toggleMutation.mutate({ id: produtoId, ativo: true });
  }, [produtos, getLimiteValor, toggleMutation]);

  const handleToggle = useCallback((id: string, ativo: boolean) => {
    toggleMutation.mutate({ id, ativo });
  }, [toggleMutation]);

  const handleFichaOpen = useCallback((id: string, custo: number) => {
    setFichaTarget(id);
    setCustoInsumos(custo);
    setFichaOpen(true);
  }, []);

  const custoAtual = modoCusto === "insumos" ? custoInsumos : precoCusto;
  const vendaNum = precoVenda;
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

  // Memoized: Active products grouped by category
  const grouped = useMemo(() => categorias
    .filter((cat) => isAdmin || cat.ativo)
    .map((cat) => ({
      ...cat,
      produtos: produtos.filter((p) => p.categoria_id === cat.id && p.ativo),
    })), [categorias, produtos, isAdmin]);

  // Memoized: Inactive products that have comanda references
  const inativos = useMemo(() => isAdmin
    ? produtos.filter(p => !p.ativo && produtosComComanda.has(p.id))
    : [], [produtos, produtosComComanda, isAdmin]);

  const cardProps = useMemo(() => ({
    isAdmin,
    podeUsarInsumos,
    custosInsumos,
    onEdit: openEdit,
    onDelete: handleDeleteClick,
    onToggle: handleToggle,
    onReactivate: handleReactivate,
    onFichaOpen: handleFichaOpen,
  }), [isAdmin, podeUsarInsumos, custosInsumos, openEdit, handleDeleteClick, handleToggle, handleReactivate, handleFichaOpen]);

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
          <Dialog open={dialogOpen} onOpenChange={(o) => {
            if (!o) { resetForm(); return; }
            if (!editId) {
              const ativos = produtos.filter(p => p.ativo).length;
              const limite = getLimiteValor("max_produtos");
              if (limite !== undefined && ativos >= limite) {
                setLimiteModalOpen(true);
                return;
              }
            }
            setDialogOpen(true);
          }}>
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
                <Separator />

                {podeUsarInsumos && (
                  <div className="space-y-3">
                    <Label>Como deseja definir o custo?</Label>
                    <RadioGroup value={modoCusto} onValueChange={(v) => {
                      setModoCusto(v as "manual" | "insumos");
                    }} className="grid grid-cols-2 gap-2">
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
                )}

                {(modoCusto === "manual" || !podeUsarInsumos) && (
                  <div className="space-y-3">
                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-2">
                        <Label>Preço Custo (R$)</Label>
                        <CurrencyInput value={precoCusto} onChange={setPrecoCusto} className="h-10 rounded-md border-input bg-background text-base md:text-sm" />
                      </div>
                      <div className="space-y-2">
                        <Label>Preço Venda (R$)</Label>
                        <CurrencyInput value={precoVenda} onChange={setPrecoVenda} className="h-10 rounded-md border-input bg-background text-base md:text-sm" />
                      </div>
                    </div>
                    {!editId && (
                      <div className="space-y-2">
                        <Label>Qual é o estoque desse produto atualmente?</Label>
                        <Input type="number" min="0" value={estoqueInicial} onChange={(e) => setEstoqueInicial(e.target.value)} placeholder="0" />
                      </div>
                    )}
                  </div>
                )}

                {modoCusto === "insumos" && podeUsarInsumos && (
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
                      <CurrencyInput value={precoVenda} onChange={setPrecoVenda} className="h-10 rounded-md border-input bg-background text-base md:text-sm" />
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

                <div className="space-y-2">
                  <Label>Estoque Mínimo</Label>
                  <Input type="number" min="0" value={estoqueMinimo || ""} onChange={(e) => setEstoqueMinimo(e.target.value)} placeholder="0" />
                  <p className="text-xs text-muted-foreground">Te avisamos quando o estoque chegar nesse número</p>
                </div>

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

      {/* Produtos ativos por categoria */}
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
                    const card = <ProductCard key={p.id} produto={p} {...cardProps} />;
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

      {/* ── Seção de Produtos Inativos (colapsável) ── */}
      {isAdmin && inativos.length > 0 && (
        <InativosCollapsible inativos={inativos} cardProps={cardProps} />
      )}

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

      {/* Modal: Exclusão direta (produto sem vínculo com comandas) */}
      <AlertDialog open={!!deleteConfirmId} onOpenChange={(open) => { if (!open) setDeleteConfirmId(null); }}>
        <AlertDialogContent className="border-border bg-popover text-popover-foreground sm:rounded-2xl">
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2">
              <Trash2 className="h-5 w-5 text-destructive" />
              Excluir produto?
            </AlertDialogTitle>
            <AlertDialogDescription>
              O produto será removido permanentemente do cardápio, incluindo sua ficha técnica e vínculos com insumos.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => deleteConfirmId && deleteMutation.mutate(deleteConfirmId)}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90 font-bold"
            >
              Excluir
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Modal: Desativação (produto com vínculo em comandas) */}
      <AlertDialog open={!!deactivateModalId} onOpenChange={(open) => { if (!open) setDeactivateModalId(null); }}>
        <AlertDialogContent className="border-border bg-popover text-popover-foreground sm:rounded-2xl">
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-amber-400" />
              Produto usado em comandas
            </AlertDialogTitle>
            <AlertDialogDescription asChild>
              <div className="space-y-3">
                <p>
                  Este produto já foi utilizado em comandas. Se excluí-lo, você perderá as informações das comandas que o utilizaram.
                </p>
                <p>
                  Por isso, vamos apenas <strong className="text-foreground">desativá-lo</strong> — ele sumirá do seu cardápio e das comandas, mas poderá ser reativado a qualquer momento.
                </p>
                <div className="rounded-xl border border-amber-500/20 bg-amber-500/5 p-3 text-xs text-amber-300/80">
                  <strong>Atenção:</strong> Se você exceder o limite de produtos do seu plano, precisará desativar outro produto antes de reativar este.
                </div>
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => deactivateModalId && deactivateMutation.mutate(deactivateModalId)}
              className="bg-amber-500 text-black hover:bg-amber-400 font-bold"
            >
              <EyeOff className="h-4 w-4 mr-1.5" />
              Desativar produto
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      {/* Modal Limite de Produtos */}
      <AlertDialog open={limiteModalOpen} onOpenChange={setLimiteModalOpen}>
        <AlertDialogContent className="border-border bg-popover text-popover-foreground sm:rounded-2xl">
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2 text-foreground">
              <AlertTriangle className="h-5 w-5 text-amber-500" />
              Limite de produtos atingido
            </AlertDialogTitle>
            <AlertDialogDescription className="text-muted-foreground space-y-3">
              <p>
                Seu plano atual permite no máximo <strong className="text-foreground">{getLimiteValor("max_produtos")}</strong> produtos ativos no cardápio e você já está utilizando todos.
              </p>
              <div className="rounded-xl border border-border bg-muted/50 p-4 space-y-2">
                <p className="text-sm font-semibold text-foreground">O que você pode fazer:</p>
                <ul className="text-sm space-y-1.5 list-disc pl-4">
                  <li><strong>Desativar</strong> produtos que não está usando para liberar espaço</li>
                  <li><strong>Fazer upgrade</strong> do plano para ter mais produtos</li>
                </ul>
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="gap-2 sm:gap-0">
            <AlertDialogCancel>Entendi</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => { setLimiteModalOpen(false); window.location.href = "/upgrade"; }}
              className="bg-primary text-primary-foreground hover:bg-primary/90 font-bold"
            >
              <Sparkles className="h-4 w-4 mr-1.5" />
              Fazer upgrade
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
