import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { toast } from "sonner";
import { Plus, Trash2, FlaskConical } from "lucide-react";

type Insumo = {
  id: string;
  nome: string;
  unidade_medida: string;
  custo_unitario_atual: number;
};

type Ingrediente = {
  id?: string; // produto_insumos.id
  insumo_id: string;
  quantidade_usada: number;
  insumo?: Insumo;
};

interface Props {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  produtoId: string | null; // null = novo produto (salva depois)
  estabelecimentoId: string;
  precoVenda: number;
  onCustoChange: (custo: number) => void;
  // Para novo produto: acumula ingredientes sem salvar no banco ainda
  ingredientesIniciais?: Ingrediente[];
  onIngredientesChange?: (ings: Ingrediente[]) => void;
}

export default function FichaTecnicaModal({
  open, onOpenChange, produtoId, estabelecimentoId, precoVenda, onCustoChange,
  ingredientesIniciais = [], onIngredientesChange,
}: Props) {
  const queryClient = useQueryClient();
  const [ingredientes, setIngredientes] = useState<Ingrediente[]>(ingredientesIniciais);
  const [insumoSel, setInsumoSel] = useState("");
  const [qtdUsada, setQtdUsada] = useState("");

  const { data: insumos = [] } = useQuery({
    queryKey: ["insumos", estabelecimentoId],
    enabled: open,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("insumos")
        .select("id, nome, unidade_medida, custo_unitario_atual")
        .eq("estabelecimento_id", estabelecimentoId)
        .order("nome");
      if (error) throw error;
      return data as Insumo[];
    },
  });

  // Load existing ficha técnica when editing a product
  const { data: fichaExistente = [] } = useQuery({
    queryKey: ["produto-insumos", produtoId],
    enabled: open && !!produtoId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("produto_insumos")
        .select("id, insumo_id, quantidade_usada, insumos(id, nome, unidade_medida, custo_unitario_atual)")
        .eq("produto_id", produtoId!);
      if (error) throw error;
      return data.map((d: any) => ({
        id: d.id,
        insumo_id: d.insumo_id,
        quantidade_usada: d.quantidade_usada,
        insumo: d.insumos,
      })) as Ingrediente[];
    },
  });

  useEffect(() => {
    if (produtoId && fichaExistente.length > 0) {
      setIngredientes(fichaExistente);
    } else if (!produtoId) {
      setIngredientes(ingredientesIniciais);
    }
  }, [fichaExistente, produtoId]);

  // Recalculate cost whenever ingredients change
  useEffect(() => {
    const total = ingredientes.reduce((acc, ing) => {
      const ins = insumos.find(i => i.id === ing.insumo_id) ?? ing.insumo;
      if (!ins) return acc;
      return acc + ins.custo_unitario_atual * ing.quantidade_usada;
    }, 0);
    onCustoChange(total);
    onIngredientesChange?.(ingredientes);
  }, [ingredientes, insumos]);

  const saveMutation = useMutation({
    mutationFn: async () => {
      if (!produtoId) return; // será salvo ao criar produto
      // Delete all existing and re-insert
      await supabase.from("produto_insumos").delete().eq("produto_id", produtoId);
      if (ingredientes.length > 0) {
        const { error } = await supabase.from("produto_insumos").insert(
          ingredientes.map(ing => ({
            produto_id: produtoId,
            insumo_id: ing.insumo_id,
            quantidade_usada: ing.quantidade_usada,
          }))
        );
        if (error) throw error;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["produto-insumos", produtoId] });
      toast.success("Ficha técnica salva");
      onOpenChange(false);
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const addIngrediente = () => {
    if (!insumoSel || !qtdUsada) return;
    const qtd = parseFloat(qtdUsada);
    if (isNaN(qtd) || qtd <= 0) { toast.error("Informe uma quantidade válida"); return; }
    if (ingredientes.some(i => i.insumo_id === insumoSel)) { toast.error("Insumo já adicionado"); return; }
    const ins = insumos.find(i => i.id === insumoSel);
    setIngredientes(prev => [...prev, { insumo_id: insumoSel, quantidade_usada: qtd, insumo: ins }]);
    setInsumoSel("");
    setQtdUsada("");
  };

  const removeIngrediente = (insumo_id: string) => {
    setIngredientes(prev => prev.filter(i => i.insumo_id !== insumo_id));
  };

  const updateQtd = (insumo_id: string, qtd: string) => {
    const v = parseFloat(qtd);
    setIngredientes(prev => prev.map(i =>
      i.insumo_id === insumo_id ? { ...i, quantidade_usada: isNaN(v) ? 0 : v } : i
    ));
  };

  const custoTotal = ingredientes.reduce((acc, ing) => {
    const ins = insumos.find(i => i.id === ing.insumo_id) ?? ing.insumo;
    if (!ins) return acc;
    return acc + ins.custo_unitario_atual * ing.quantidade_usada;
  }, 0);

  const lucro = precoVenda - custoTotal;
  const margem = custoTotal > 0 ? (lucro / custoTotal) * 100 : 0;
  const selectedInsumo = insumos.find(i => i.id === insumoSel);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <FlaskConical className="h-4 w-4 text-primary" />
            Ficha Técnica
          </DialogTitle>
        </DialogHeader>

        {insumos.length === 0 ? (
          <div className="text-center py-8 space-y-2">
            <FlaskConical className="h-10 w-10 text-muted-foreground mx-auto" />
            <p className="text-sm text-muted-foreground">Nenhum insumo cadastrado.</p>
            <p className="text-xs text-muted-foreground">Cadastre insumos em <strong>Configurações → Insumos</strong>.</p>
          </div>
        ) : (
          <div className="space-y-4">
            {/* Add ingredient */}
            <div className="rounded-lg border p-3 space-y-3">
              <p className="text-sm font-medium text-foreground">Adicionar ingrediente</p>
              <div className="space-y-2">
                <Label className="text-xs">Insumo</Label>
                <Select value={insumoSel} onValueChange={setInsumoSel}>
                  <SelectTrigger><SelectValue placeholder="Selecione o insumo" /></SelectTrigger>
                  <SelectContent>
                    {insumos.filter(i => !ingredientes.some(ing => ing.insumo_id === i.id)).map(i => (
                      <SelectItem key={i.id} value={i.id}>{i.nome} · R$ {i.custo_unitario_atual.toFixed(4)}/{i.unidade_medida}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="flex gap-2">
                <div className="flex-1 space-y-2">
                  <Label className="text-xs">Quantidade{selectedInsumo ? ` (${selectedInsumo.unidade_medida})` : ""}</Label>
                  <Input
                    type="number"
                    step="0.001"
                    min="0.001"
                    value={qtdUsada}
                    onChange={e => setQtdUsada(e.target.value)}
                    placeholder="Ex: 150"
                    onKeyDown={e => e.key === "Enter" && (e.preventDefault(), addIngrediente())}
                  />
                </div>
                {insumoSel && qtdUsada && selectedInsumo && (
                  <div className="flex-1 space-y-2">
                    <Label className="text-xs">Custo parcial</Label>
                    <div className="flex h-10 items-center rounded-md border bg-muted px-3 text-sm font-medium">
                      R$ {(selectedInsumo.custo_unitario_atual * parseFloat(qtdUsada || "0")).toFixed(4)}
                    </div>
                  </div>
                )}
              </div>
              <Button type="button" size="sm" variant="outline" className="w-full" onClick={addIngrediente} disabled={!insumoSel || !qtdUsada}>
                <Plus className="h-3.5 w-3.5 mr-1" /> Adicionar
              </Button>
            </div>

            {/* Ingredient list */}
            {ingredientes.length > 0 && (
              <div className="space-y-2">
                <p className="text-sm font-medium text-foreground">Ingredientes</p>
                {ingredientes.map((ing) => {
                  const ins = insumos.find(i => i.id === ing.insumo_id) ?? ing.insumo;
                  const custoP = ins ? ins.custo_unitario_atual * ing.quantidade_usada : 0;
                  return (
                    <div key={ing.insumo_id} className="flex items-center gap-2 text-sm">
                      <div className="flex-1">
                        <p className="font-medium text-foreground">{ins?.nome ?? "—"}</p>
                        <p className="text-xs text-muted-foreground">R$ {custoP.toFixed(4)}</p>
                      </div>
                      <Input
                        type="number"
                        step="0.001"
                        min="0.001"
                        value={String(ing.quantidade_usada)}
                        onChange={e => updateQtd(ing.insumo_id, e.target.value)}
                        className="w-24 h-8 text-sm"
                      />
                      <span className="text-xs text-muted-foreground w-10">{ins?.unidade_medida}</span>
                      <Button variant="ghost" size="icon" className="h-7 w-7 shrink-0" onClick={() => removeIngrediente(ing.insumo_id)}>
                        <Trash2 className="h-3.5 w-3.5 text-destructive" />
                      </Button>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Cost summary */}
            {ingredientes.length > 0 && (
              <>
                <Separator />
                <div className="bg-muted rounded-md p-3 space-y-1 text-sm">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Custo total</span>
                    <span className="font-semibold text-foreground">R$ {custoTotal.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Preço de venda</span>
                    <span className="font-semibold text-foreground">R$ {precoVenda.toFixed(2)}</span>
                  </div>
                  <Separator />
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Lucro estimado</span>
                    <span className={`font-bold ${lucro >= 0 ? "text-[hsl(142,71%,35%)]" : "text-destructive"}`}>R$ {lucro.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Margem</span>
                    <span className={`font-bold ${margem >= 0 ? "text-[hsl(142,71%,35%)]" : "text-destructive"}`}>{margem.toFixed(1)}%</span>
                  </div>
                </div>
              </>
            )}

            {produtoId && (
              <Button className="w-full" onClick={() => saveMutation.mutate()} disabled={saveMutation.isPending}>
                {saveMutation.isPending ? "Salvando..." : "Salvar Ficha Técnica"}
              </Button>
            )}
            {!produtoId && ingredientes.length > 0 && (
              <p className="text-xs text-muted-foreground text-center">A ficha técnica será salva ao criar o produto.</p>
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
