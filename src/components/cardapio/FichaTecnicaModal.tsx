import { useState, useEffect, useRef } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { toast } from "sonner";
import { Plus, Trash2, FlaskConical, Boxes } from "lucide-react";

// ─── Types ────────────────────────────────────────────────────────────────────

type Insumo = {
  id: string;
  nome: string;
  unidade_medida: string;
  custo_unitario_atual: number;
};

type Preparo = {
  id: string;
  nome: string;
  unidade_medida: string;
  custo_unitario_calculado: number;
  rendimento_total: number;
};

/** Ingrediente unificado: pode ser insumo ou preparo */
export type Ingrediente = {
  id?: string;
  tipo: "insumo" | "preparo";
  ref_id: string;       // insumo_id ou preparo_id
  quantidade_usada: number; // sempre na unidade base do insumo/preparo
  ref?: Insumo | Preparo;
};

interface Props {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  produtoId: string | null;
  estabelecimentoId: string;
  precoVenda: number;
  onCustoChange: (custo: number) => void;
  ingredientesIniciais?: Ingrediente[];
  onIngredientesChange?: (ings: Ingrediente[]) => void;
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

/** Opções de unidade de entrada dado a unidade BASE do insumo */
function getUnidadesInput(unidadeBase: string): string[] {
  if (unidadeBase === "g")  return ["g", "kg"];
  if (unidadeBase === "ml") return ["ml", "l"];
  return [unidadeBase];
}

/** Converte quantidade digitada para a unidade BASE do insumo */
function converterParaBase(qtd: number, unidadeBase: string, unidadeUsada: string): number {
  if (unidadeBase === "g"  && unidadeUsada === "kg") return qtd * 1000;
  if (unidadeBase === "ml" && unidadeUsada === "l")  return qtd * 1000;
  return qtd;
}

/** Formata quantidade para exibição inteligente */
function formatQtdIngrediente(qtd: number, unidade: string): string {
  if (unidade === "g" && qtd >= 1000) {
    const kg = qtd / 1000;
    return `${kg % 1 === 0 ? kg.toFixed(0) : kg.toFixed(3).replace(/\.?0+$/, "")} kg`;
  }
  if (unidade === "ml" && qtd >= 1000) {
    const l = qtd / 1000;
    return `${l % 1 === 0 ? l.toFixed(0) : l.toFixed(3).replace(/\.?0+$/, "")} L`;
  }
  return `${qtd % 1 === 0 ? qtd.toFixed(0) : qtd.toFixed(3).replace(/\.?0+$/, "")} ${unidade}`;
}

function getCustoUnitario(ref: Insumo | Preparo | undefined, tipo: "insumo" | "preparo"): number {
  if (!ref) return 0;
  if (tipo === "insumo") return (ref as Insumo).custo_unitario_atual;
  return (ref as Preparo).custo_unitario_calculado;
}

function getUnidade(ref: Insumo | Preparo | undefined): string {
  return ref?.unidade_medida ?? "";
}

// ─── Component ───────────────────────────────────────────────────────────────

export default function FichaTecnicaModal({
  open, onOpenChange, produtoId, estabelecimentoId, precoVenda, onCustoChange,
  ingredientesIniciais = [], onIngredientesChange,
}: Props) {
  const queryClient = useQueryClient();
  const [ingredientes, setIngredientes] = useState<Ingrediente[]>(ingredientesIniciais);

  // Tipo sendo adicionado: "insumo" ou "preparo"
  const [tipoAdd, setTipoAdd] = useState<"insumo" | "preparo">("insumo");
  const [refSel, setRefSel] = useState("");
  const [qtdInput, setQtdInput] = useState("");
  const [unidadeInput, setUnidadeInput] = useState("");

  // ── Queries ──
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

  const { data: preparos = [] } = useQuery({
    queryKey: ["preparos", estabelecimentoId],
    enabled: open,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("preparos")
        .select("id, nome, unidade_medida, custo_unitario_calculado, rendimento_total")
        .eq("estabelecimento_id", estabelecimentoId)
        .order("nome");
      if (error) throw error;
      return data as Preparo[];
    },
  });

  // Load existing ficha técnica when editing
  const { data: fichaInsumos = [] } = useQuery({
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
        tipo: "insumo" as const,
        ref_id: d.insumo_id,
        quantidade_usada: d.quantidade_usada,
        ref: d.insumos,
      })) as Ingrediente[];
    },
  });

  const { data: fichaPreparos = [] } = useQuery({
    queryKey: ["produto-preparos", produtoId],
    enabled: open && !!produtoId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("produto_preparos" as any)
        .select("id, preparo_id, quantidade_usada, preparos(id, nome, unidade_medida, custo_unitario_calculado, rendimento_total)")
        .eq("produto_id", produtoId!);
      if (error) throw error;
      return data.map((d: any) => ({
        id: d.id,
        tipo: "preparo" as const,
        ref_id: d.preparo_id,
        quantidade_usada: d.quantidade_usada,
        ref: d.preparos,
      })) as Ingrediente[];
    },
  });

  // Load saved ficha when editing an existing product
  useEffect(() => {
    if (produtoId && (fichaInsumos.length > 0 || fichaPreparos.length > 0)) {
      setIngredientes([...fichaInsumos, ...fichaPreparos]);
    }
  }, [fichaInsumos, fichaPreparos, produtoId]);

  // Sync back from parent only when the modal first opens for a new product
  const initializedRef = useRef(false);
  useEffect(() => {
    if (!open) {
      initializedRef.current = false;
      return;
    }
    if (!produtoId && !initializedRef.current) {
      initializedRef.current = true;
      setIngredientes(ingredientesIniciais);
    }
  }, [open]);

  // Recalculate cost — use refs to avoid stale closure loops
  const onCustoChangeRef = useRef(onCustoChange);
  const onIngredientesChangeRef = useRef(onIngredientesChange);
  onCustoChangeRef.current = onCustoChange;
  onIngredientesChangeRef.current = onIngredientesChange;

  useEffect(() => {
    const total = ingredientes.reduce((acc, ing) => {
      const ref = ing.ref
        ?? (ing.tipo === "insumo" ? insumos.find(i => i.id === ing.ref_id) : preparos.find(p => p.id === ing.ref_id));
      return acc + getCustoUnitario(ref, ing.tipo) * ing.quantidade_usada;
    }, 0);
    onCustoChangeRef.current(total);
    onIngredientesChangeRef.current?.(ingredientes);
  }, [ingredientes, insumos, preparos]);

  // ── Save mutation ──
  const saveMutation = useMutation({
    mutationFn: async () => {
      if (!produtoId) return;
      // Insumos
      await supabase.from("produto_insumos").delete().eq("produto_id", produtoId);
      const insItems = ingredientes.filter(i => i.tipo === "insumo");
      if (insItems.length > 0) {
        const { error } = await supabase.from("produto_insumos").insert(
          insItems.map(ing => ({ produto_id: produtoId, insumo_id: ing.ref_id, quantidade_usada: ing.quantidade_usada }))
        );
        if (error) throw error;
      }
      // Preparos
      await supabase.from("produto_preparos" as any).delete().eq("produto_id", produtoId);
      const prepItems = ingredientes.filter(i => i.tipo === "preparo");
      if (prepItems.length > 0) {
        const { error } = await supabase.from("produto_preparos" as any).insert(
          prepItems.map(ing => ({ produto_id: produtoId, preparo_id: ing.ref_id, quantidade_usada: ing.quantidade_usada }))
        );
        if (error) throw error;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["produto-insumos", produtoId] });
      queryClient.invalidateQueries({ queryKey: ["produto-preparos", produtoId] });
      toast.success("Ficha técnica salva");
      onOpenChange(false);
    },
    onError: (e: Error) => toast.error(e.message),
  });

  // ── Helpers ──
  const selectedRef: Insumo | Preparo | undefined = tipoAdd === "insumo"
    ? insumos.find(i => i.id === refSel)
    : preparos.find(p => p.id === refSel);

  const unidadeBase = selectedRef?.unidade_medida ?? "";
  const opcoesUnidade = unidadeBase ? getUnidadesInput(unidadeBase) : [];
  const unidadeEfetiva = unidadeInput || opcoesUnidade[0] || unidadeBase;

  const addIngrediente = () => {
    if (!refSel || !qtdInput) return;
    const qtd = parseFloat(qtdInput);
    if (isNaN(qtd) || qtd <= 0) { toast.error("Informe uma quantidade válida"); return; }
    if (ingredientes.some(i => i.ref_id === refSel && i.tipo === tipoAdd)) {
      toast.error(`${tipoAdd === "insumo" ? "Insumo" : "Preparo"} já adicionado`); return;
    }
    const qtdBase = converterParaBase(qtd, unidadeBase, unidadeEfetiva);
    setIngredientes(prev => [...prev, { tipo: tipoAdd, ref_id: refSel, quantidade_usada: qtdBase, ref: selectedRef }]);
    setRefSel("");
    setQtdInput("");
    setUnidadeInput("");
  };

  const removeIngrediente = (tipo: "insumo" | "preparo", ref_id: string) => {
    setIngredientes(prev => prev.filter(i => !(i.ref_id === ref_id && i.tipo === tipo)));
  };

  const updateQtd = (tipo: "insumo" | "preparo", ref_id: string, val: string) => {
    const v = parseFloat(val);
    setIngredientes(prev => prev.map(i =>
      i.ref_id === ref_id && i.tipo === tipo ? { ...i, quantidade_usada: isNaN(v) ? 0 : v } : i
    ));
  };

  const custoTotal = ingredientes.reduce((acc, ing) => {
    const ref = ing.ref
      ?? (ing.tipo === "insumo" ? insumos.find(i => i.id === ing.ref_id) : preparos.find(p => p.id === ing.ref_id));
    return acc + getCustoUnitario(ref, ing.tipo) * ing.quantidade_usada;
  }, 0);

  const lucro = precoVenda - custoTotal;
  const margem = custoTotal > 0 ? (lucro / custoTotal) * 100 : 0;

  const temInsumos = insumos.length > 0;
  const temPreparos = preparos.length > 0;
  const temQualquer = temInsumos || temPreparos;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <FlaskConical className="h-4 w-4 text-primary" />
            Ficha Técnica
          </DialogTitle>
        </DialogHeader>

        {!temQualquer ? (
          <div className="text-center py-8 space-y-2">
            <FlaskConical className="h-10 w-10 text-muted-foreground mx-auto" />
            <p className="text-sm text-muted-foreground">Nenhum insumo ou preparo cadastrado.</p>
            <p className="text-xs text-muted-foreground">Cadastre em <strong>Configurações → Insumos / Preparos</strong>.</p>
          </div>
        ) : (
          <div className="space-y-4">

            {/* ── Toggle: Insumo ou Preparo ── */}
            <div className="flex rounded-lg border overflow-hidden text-sm">
              <button
                type="button"
                className={`flex-1 flex items-center justify-center gap-1.5 py-2 transition-colors ${tipoAdd === "insumo" ? "bg-primary text-primary-foreground" : "bg-background text-muted-foreground hover:bg-muted"}`}
                onClick={() => { setTipoAdd("insumo"); setRefSel(""); setQtdInput(""); setUnidadeInput(""); }}
              >
                <Boxes className="h-3.5 w-3.5" /> Insumo
              </button>
              <button
                type="button"
                className={`flex-1 flex items-center justify-center gap-1.5 py-2 transition-colors ${tipoAdd === "preparo" ? "bg-primary text-primary-foreground" : "bg-background text-muted-foreground hover:bg-muted"}`}
                onClick={() => { setTipoAdd("preparo"); setRefSel(""); setQtdInput(""); setUnidadeInput(""); }}
                disabled={!temPreparos}
              >
                <FlaskConical className="h-3.5 w-3.5" /> Preparo
                {!temPreparos && <span className="text-xs opacity-60">(nenhum)</span>}
              </button>
            </div>

            {/* ── Adicionar ingrediente ── */}
            <div className="rounded-lg border p-3 space-y-3">
              <p className="text-sm font-medium text-foreground">
                Adicionar {tipoAdd === "insumo" ? "insumo" : "preparo"}
              </p>

              <div className="space-y-2">
                <Label className="text-xs">{tipoAdd === "insumo" ? "Insumo" : "Preparo"}</Label>
                <Select value={refSel} onValueChange={v => { setRefSel(v); setUnidadeInput(""); }}>
                  <SelectTrigger><SelectValue placeholder={`Selecione o ${tipoAdd}`} /></SelectTrigger>
                  <SelectContent>
                    {tipoAdd === "insumo"
                      ? insumos
                          .filter(i => !ingredientes.some(ing => ing.ref_id === i.id && ing.tipo === "insumo"))
                          .map(i => (
                            <SelectItem key={i.id} value={i.id}>
                              {i.nome} · R$ {i.custo_unitario_atual.toFixed(2)}/{i.unidade_medida}
                            </SelectItem>
                          ))
                      : preparos
                          .filter(p => !ingredientes.some(ing => ing.ref_id === p.id && ing.tipo === "preparo"))
                          .map(p => (
                            <SelectItem key={p.id} value={p.id}>
                              {p.nome} · R$ {p.custo_unitario_calculado.toFixed(2)}/{p.unidade_medida}
                            </SelectItem>
                          ))
                    }
                  </SelectContent>
                </Select>
              </div>

              {/* Quantidade + unidade */}
              <div className="flex gap-2">
                <div className="flex-1 space-y-2">
                  <Label className="text-xs">Quantidade</Label>
                  <Input
                    type="number"
                    step="0.001"
                    min="0.001"
                    value={qtdInput}
                    onChange={e => setQtdInput(e.target.value)}
                    placeholder="Ex: 150"
                    onKeyDown={e => { if (e.key === "Enter") { e.preventDefault(); addIngrediente(); } }}
                  />
                </div>

                {/* Seletor de unidade */}
                {selectedRef && (() => {
                  const opts = getUnidadesInput(unidadeBase);
                  if (opts.length === 1) {
                    return (
                      <div className="space-y-2">
                        <Label className="text-xs">Unidade</Label>
                        <div className="flex h-10 items-center rounded-md border bg-muted px-3 text-sm text-muted-foreground w-20">
                          {opts[0]}
                        </div>
                      </div>
                    );
                  }
                  return (
                    <div className="space-y-2">
                      <Label className="text-xs">Unidade</Label>
                      <Select value={unidadeEfetiva} onValueChange={setUnidadeInput}>
                        <SelectTrigger className="w-24"><SelectValue /></SelectTrigger>
                        <SelectContent>
                          {opts.map(u => <SelectItem key={u} value={u}>{u}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    </div>
                  );
                })()}

                {/* Custo parcial */}
                {refSel && qtdInput && selectedRef && (
                  <div className="space-y-2">
                    <Label className="text-xs">Custo parcial</Label>
                    <div className="flex h-10 items-center rounded-md border bg-muted px-3 text-sm font-medium whitespace-nowrap">
                      R$ {(getCustoUnitario(selectedRef, tipoAdd) * converterParaBase(parseFloat(qtdInput) || 0, unidadeBase, unidadeEfetiva)).toFixed(2)}
                    </div>
                  </div>
                )}
              </div>

              <Button
                type="button" size="sm" variant="outline" className="w-full"
                onClick={addIngrediente} disabled={!refSel || !qtdInput}
              >
                <Plus className="h-3.5 w-3.5 mr-1" /> Adicionar
              </Button>
            </div>

            {/* ── Lista de ingredientes ── */}
            {ingredientes.length > 0 && (
              <div className="space-y-2">
                <p className="text-sm font-medium text-foreground">Ingredientes</p>
                {ingredientes.map((ing) => {
                  const ref = ing.ref
                    ?? (ing.tipo === "insumo" ? insumos.find(i => i.id === ing.ref_id) : preparos.find(p => p.id === ing.ref_id));
                  const custo = getCustoUnitario(ref, ing.tipo) * ing.quantidade_usada;
                  return (
                    <div key={`${ing.tipo}-${ing.ref_id}`} className="flex items-center gap-2 text-sm">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-1.5">
                          {ing.tipo === "preparo"
                            ? <FlaskConical className="h-3 w-3 text-muted-foreground shrink-0" />
                            : <Boxes className="h-3 w-3 text-muted-foreground shrink-0" />
                          }
                          <p className="font-medium text-foreground truncate">{ref?.nome ?? "—"}</p>
                        </div>
                        <p className="text-xs text-muted-foreground ml-4">R$ {custo.toFixed(2)}</p>
                      </div>
                      <Input
                        type="number"
                        step="0.001"
                        min="0.001"
                        value={String(ing.quantidade_usada)}
                        onChange={e => updateQtd(ing.tipo, ing.ref_id, e.target.value)}
                        className="w-28 h-8 text-sm"
                      />
                      <span className="text-xs text-muted-foreground w-8 shrink-0">{getUnidade(ref)}</span>
                      <Button
                        variant="ghost" size="icon" className="h-7 w-7 shrink-0"
                        onClick={() => removeIngrediente(ing.tipo, ing.ref_id)}
                      >
                        <Trash2 className="h-3.5 w-3.5 text-destructive" />
                      </Button>
                    </div>
                  );
                })}
              </div>
            )}

            {/* ── Resumo de custo ── */}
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
                    <span className={`font-bold ${lucro >= 0 ? "text-[hsl(142,71%,35%)]" : "text-destructive"}`}>
                      R$ {lucro.toFixed(2)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Margem</span>
                    <span className={`font-bold ${margem >= 0 ? "text-[hsl(142,71%,35%)]" : "text-destructive"}`}>
                      {margem.toFixed(1)}%
                    </span>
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
              <p className="text-xs text-muted-foreground text-center">
                A ficha técnica será salva ao criar o produto.
              </p>
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
