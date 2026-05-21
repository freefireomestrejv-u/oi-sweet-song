import { useState, useEffect, useRef } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { Plus, Trash2, FlaskConical, Boxes, Calculator } from "lucide-react";
import { formatBRL } from "@/utils/format";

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

export type Ingrediente = {
  id?: string;
  tipo: "insumo" | "preparo";
  ref_id: string;
  quantidade_usada: number;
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

function getUnidadesInput(unidadeBase: string): string[] {
  if (unidadeBase === "g" || unidadeBase === "kg")  return ["g", "kg"];
  if (unidadeBase === "ml" || unidadeBase === "l") return ["ml", "l"];
  return [unidadeBase];
}

function converterParaBase(qtd: number, unidadeBase: string, unidadeUsada: string): number {
  if (unidadeBase === "g"  && unidadeUsada === "kg") return qtd * 1000;
  if (unidadeBase === "kg" && unidadeUsada === "g")  return qtd / 1000;
  if (unidadeBase === "ml" && unidadeUsada === "l")  return qtd * 1000;
  if (unidadeBase === "l"  && unidadeUsada === "ml") return qtd / 1000;
  return qtd;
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
  const [tipoAdd, setTipoAdd] = useState<"insumo" | "preparo">("insumo");
  const [refSel, setRefSel] = useState("");
  const [qtdInput, setQtdInput] = useState("");
  const [unidadeInput, setUnidadeInput] = useState("");

  // ── Queries ──────────────────────────────────────────────────────────────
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
        id: d.id, tipo: "insumo" as const,
        ref_id: d.insumo_id, quantidade_usada: d.quantidade_usada, ref: d.insumos,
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
        id: d.id, tipo: "preparo" as const,
        ref_id: d.preparo_id, quantidade_usada: d.quantidade_usada, ref: d.preparos,
      })) as Ingrediente[];
    },
  });

  useEffect(() => {
    if (produtoId && (fichaInsumos.length > 0 || fichaPreparos.length > 0)) {
      setIngredientes([...fichaInsumos, ...fichaPreparos]);
    }
  }, [fichaInsumos, fichaPreparos, produtoId]);

  const initializedRef = useRef(false);
  useEffect(() => {
    if (!open) { initializedRef.current = false; return; }
    if (!produtoId && !initializedRef.current) {
      initializedRef.current = true;
      setIngredientes(ingredientesIniciais);
    }
  }, [open]);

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

  // ── Save ──────────────────────────────────────────────────────────────────
  const saveMutation = useMutation({
    mutationFn: async () => {
      if (!produtoId) return;
      await supabase.from("produto_insumos").delete().eq("produto_id", produtoId);
      const insItems = ingredientes.filter(i => i.tipo === "insumo");
      if (insItems.length > 0) {
        const { error } = await supabase.from("produto_insumos").insert(
          insItems.map(ing => ({ produto_id: produtoId, insumo_id: ing.ref_id, quantidade_usada: ing.quantidade_usada }))
        );
        if (error) throw error;
      }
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
    onError: (e: Error) => toast.error(e.message ?? "Erro ao salvar ficha técnica. Tente novamente."),
  });

  // ── Derived ───────────────────────────────────────────────────────────────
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
    setRefSel(""); setQtdInput(""); setUnidadeInput("");
  };

  const removeIngrediente = (tipo: "insumo" | "preparo", ref_id: string) =>
    setIngredientes(prev => prev.filter(i => !(i.ref_id === ref_id && i.tipo === tipo)));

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
  const temQualquer = insumos.length > 0 || preparos.length > 0;
  const temPreparos = preparos.length > 0;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto border-zinc-800 bg-[#09090b] text-white sm:rounded-[2rem] p-0">

        {/* Header */}
        <div className="px-6 pt-6 pb-2">
          <DialogTitle className="flex items-center gap-3 text-xl font-bold text-white">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-orange-400/10 border border-orange-400/20 text-orange-400">
              <Calculator className="h-5 w-5" />
            </div>
            Ficha Técnica
          </DialogTitle>
        </div>

        <div className="px-6 pb-6 overflow-y-auto">
          {!temQualquer ? (
            <div className="text-center py-8 space-y-2">
              <FlaskConical className="h-10 w-10 text-zinc-600 mx-auto" />
              <p className="text-sm text-zinc-500">Nenhum insumo ou preparo cadastrado.</p>
              <p className="text-xs text-zinc-600">Cadastre em <strong className="text-zinc-400">Configurações → Insumos / Preparos</strong>.</p>
            </div>
          ) : (
            <div className="space-y-6 mt-4">

              {/* Toggle */}
              <div className="flex rounded-xl bg-zinc-900 p-1 border border-zinc-800">
                <button
                  type="button"
                  onClick={() => { setTipoAdd("insumo"); setRefSel(""); setQtdInput(""); setUnidadeInput(""); }}
                  className={`flex-1 flex items-center justify-center gap-2 rounded-lg py-2.5 text-sm font-bold transition-all ${tipoAdd === "insumo" ? "bg-zinc-800 text-white shadow-md" : "text-zinc-500 hover:text-zinc-300"}`}
                >
                  <Boxes className="h-4 w-4" /> Insumo
                </button>
                <button
                  type="button"
                  onClick={() => { setTipoAdd("preparo"); setRefSel(""); setQtdInput(""); setUnidadeInput(""); }}
                  disabled={!temPreparos}
                  className={`flex-1 flex items-center justify-center gap-2 rounded-lg py-2.5 text-sm font-bold transition-all ${tipoAdd === "preparo" ? "bg-zinc-800 text-white shadow-md" : "text-zinc-500 hover:text-zinc-300"} disabled:opacity-40`}
                >
                  <FlaskConical className="h-4 w-4" /> Preparo
                  {!temPreparos && <span className="text-xs opacity-60">(nenhum)</span>}
                </button>
              </div>

              {/* Form card */}
              <div className="rounded-[1.5rem] border border-zinc-800 bg-zinc-900/50 p-4 space-y-4">
                <label className="text-xs font-bold text-zinc-400 uppercase tracking-wider">
                  Selecionar {tipoAdd === "insumo" ? "Insumo" : "Preparo"}
                </label>

                <Select value={refSel} onValueChange={v => { setRefSel(v); setUnidadeInput(""); }}>
                  <SelectTrigger className="border-zinc-700 bg-zinc-950 text-white h-12 rounded-xl">
                    <SelectValue placeholder={`Selecione o ${tipoAdd}`} />
                  </SelectTrigger>
                  <SelectContent className="border-zinc-800 bg-zinc-900 text-white">
                    {tipoAdd === "insumo"
                      ? insumos
                          .filter(i => !ingredientes.some(ing => ing.ref_id === i.id && ing.tipo === "insumo"))
                          .map(i => (
                            <SelectItem key={i.id} value={i.id}>
                              {i.nome} · {formatBRL(i.custo_unitario_atual)}/{i.unidade_medida}
                            </SelectItem>
                          ))
                      : preparos
                          .filter(p => !ingredientes.some(ing => ing.ref_id === p.id && ing.tipo === "preparo"))
                          .map(p => (
                            <SelectItem key={p.id} value={p.id}>
                              {p.nome} · {formatBRL(p.custo_unitario_calculado)}/{p.unidade_medida}
                            </SelectItem>
                          ))
                    }
                  </SelectContent>
                </Select>

                <div className="flex gap-3">
                  <div className="flex-1 space-y-2">
                    <label className="text-xs font-bold text-zinc-400 uppercase tracking-wider">Qtd.</label>
                    <Input
                      type="number" step="0.001" min="0.001"
                      value={qtdInput}
                      onChange={e => setQtdInput(e.target.value)}
                      placeholder="0.00"
                      onKeyDown={e => { if (e.key === "Enter") { e.preventDefault(); addIngrediente(); } }}
                      className="h-12 rounded-xl border-zinc-700 bg-zinc-950 text-white placeholder:text-zinc-600 focus-visible:ring-orange-400"
                    />
                  </div>

                  {selectedRef && (() => {
                    const opts = getUnidadesInput(unidadeBase);
                    if (opts.length === 1) {
                      return (
                        <div className="space-y-2">
                          <label className="text-xs font-bold text-zinc-400 uppercase tracking-wider">Unid.</label>
                          <div className="flex h-12 items-center justify-center rounded-xl border border-zinc-700 bg-zinc-800 px-3 text-sm text-zinc-400 w-20">{opts[0]}</div>
                        </div>
                      );
                    }
                    return (
                      <div className="space-y-2">
                        <label className="text-xs font-bold text-zinc-400 uppercase tracking-wider">Unid.</label>
                        <Select value={unidadeEfetiva} onValueChange={setUnidadeInput}>
                          <SelectTrigger className="w-24 h-12 rounded-xl border-zinc-700 bg-zinc-950 text-white"><SelectValue /></SelectTrigger>
                          <SelectContent className="border-zinc-800 bg-zinc-900 text-white">
                            {opts.map(u => <SelectItem key={u} value={u}>{u}</SelectItem>)}
                          </SelectContent>
                        </Select>
                      </div>
                    );
                  })()}

                  {refSel && qtdInput && selectedRef && (
                    <div className="space-y-2">
                      <label className="text-xs font-bold text-zinc-400 uppercase tracking-wider">Custo</label>
                      <div className="flex h-12 items-center rounded-xl border border-zinc-700 bg-zinc-800 px-3 text-sm font-medium text-white whitespace-nowrap">
                        {formatBRL(getCustoUnitario(selectedRef, tipoAdd) * converterParaBase(parseFloat(qtdInput) || 0, unidadeBase, unidadeEfetiva))}
                      </div>
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  onClick={addIngrediente}
                  disabled={!refSel || !qtdInput}
                  className="w-full flex items-center justify-center gap-2 rounded-xl bg-orange-500 py-3 text-sm font-bold text-white hover:bg-orange-400 disabled:opacity-40 transition-colors shadow-[0_0_20px_rgba(249,115,22,0.2)]"
                >
                  <Plus className="h-4 w-4" /> Adicionar
                </button>
              </div>

              {/* Lista */}
              {ingredientes.length > 0 && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between px-1">
                    <p className="text-sm font-bold text-white">Ingredientes</p>
                    <span className="text-xs text-zinc-500">{ingredientes.length} {ingredientes.length === 1 ? "item" : "itens"}</span>
                  </div>
                  <div className="space-y-2">
                    {ingredientes.map((ing) => {
                      const ref = ing.ref
                        ?? (ing.tipo === "insumo" ? insumos.find(i => i.id === ing.ref_id) : preparos.find(p => p.id === ing.ref_id));
                      const custo = getCustoUnitario(ref, ing.tipo) * ing.quantidade_usada;
                      return (
                        <div key={`${ing.tipo}-${ing.ref_id}`} className="group flex items-center gap-3 rounded-2xl border border-zinc-800 bg-zinc-900/30 p-3 transition-all hover:bg-zinc-900 hover:border-zinc-700">
                          <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${ing.tipo === "preparo" ? "bg-indigo-500/10 text-indigo-400" : "bg-orange-500/10 text-orange-400"}`}>
                            {ing.tipo === "preparo" ? <FlaskConical className="h-5 w-5" /> : <Boxes className="h-5 w-5" />}
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-bold text-white truncate">{ref?.nome ?? "—"}</p>
                            <div className="flex items-center gap-2 text-xs text-zinc-500">
                              <span>{formatBRL(custo)}</span>
                              <span className="h-1 w-1 rounded-full bg-zinc-700" />
                              <span>{ing.tipo}</span>
                            </div>
                          </div>
                          <div className="flex items-center gap-2">
                            <div className="relative">
                              <Input
                                type="number" step="0.001" min="0.001"
                                value={String(ing.quantidade_usada)}
                                onChange={e => updateQtd(ing.tipo, ing.ref_id, e.target.value)}
                                className="h-8 w-24 rounded-lg border-zinc-700 bg-black/40 text-center text-sm text-white focus-visible:ring-orange-400 pr-6"
                              />
                              <span className="absolute right-2 top-1/2 -translate-y-1/2 text-[10px] text-zinc-500 pointer-events-none">
                                {getUnidade(ref)}
                              </span>
                            </div>
                            <button onClick={() => removeIngrediente(ing.tipo, ing.ref_id)} className="p-2 text-zinc-500 hover:text-red-400 transition-colors">
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Resumo */}
              {ingredientes.length > 0 && (
                <div className="rounded-[1.5rem] border border-zinc-800 bg-zinc-900 p-5 space-y-4">
                  <div className="flex items-center justify-between border-b border-zinc-800 pb-4">
                    <span className="text-sm text-zinc-400">Custo Total</span>
                    <span className="text-xl font-bold text-white">{formatBRL(custoTotal)}</span>
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <span className="text-xs text-zinc-500 uppercase font-bold">Preço Venda</span>
                      <p className="text-lg font-medium text-zinc-300">{formatBRL(precoVenda)}</p>
                    </div>
                    <div className="text-right">
                      <span className="text-xs text-zinc-500 uppercase font-bold">Lucro Estimado</span>
                      <p className={`text-lg font-bold ${lucro >= 0 ? "text-orange-400" : "text-red-400"}`}>
                        {formatBRL(lucro)}
                      </p>
                    </div>
                  </div>
                  <div className="relative h-2 w-full rounded-full bg-zinc-800 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${margem > 30 ? "bg-orange-400" : margem > 0 ? "bg-yellow-400" : "bg-red-400"}`}
                      style={{ width: `${Math.min(Math.max(margem, 0), 100)}%` }}
                    />
                  </div>
                  <div className="text-right text-xs font-bold text-zinc-500">
                    Margem: {margem.toFixed(1)}%
                  </div>
                </div>
              )}

              {!produtoId && ingredientes.length > 0 && (
                <div className="h-20" /> 
              )}
            </div>
          )}
        </div>

        {/* Sticky save button */}
        {ingredientes.length > 0 && (
          <div className="sticky bottom-0 left-0 right-0 border-t border-zinc-800 bg-[#09090b]/95 backdrop-blur-sm px-6 py-4">
            <button
              onClick={() => {
                if (produtoId) {
                  saveMutation.mutate();
                } else {
                  onOpenChange(false);
                }
              }}
              disabled={produtoId ? saveMutation.isPending : false}
              className="w-full rounded-xl bg-orange-500 py-3.5 text-sm font-bold text-white hover:bg-orange-400 disabled:opacity-50 transition-colors shadow-[0_0_20px_rgba(249,115,22,0.25)]"
            >
              {produtoId
                ? (saveMutation.isPending ? "Salvando..." : "Salvar Ficha Técnica")
                : "Salvar e continuar"}
            </button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
