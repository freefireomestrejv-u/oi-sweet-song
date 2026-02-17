import { useState } from "react";
import { useAuth } from "@/hooks/useAuth";
import { Navigate, Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { toast } from "sonner";
import {
  ArrowLeft, Plus, Pencil, Trash2, ChevronDown, ChevronRight,
  FlaskConical, AlertCircle, Package,
} from "lucide-react";

// ─── Types ────────────────────────────────────────────────────────────────────

type Insumo = {
  id: string;
  nome: string;
  unidade_medida: string;
  custo_unitario_atual: number;
};

type PreparoItem = {
  id?: string;
  insumo_id: string;
  quantidade_usada: number;
  insumo?: Insumo;
};

type Preparo = {
  id: string;
  nome: string;
  rendimento_total: number;
  unidade_medida: string;
  custo_total_calculado: number;
  custo_unitario_calculado: number;
  criado_em: string;
};

const UNIDADES = ["g", "kg", "ml", "litro", "unidade", "porção"];

// ─── Component ───────────────────────────────────────────────────────────────

export default function Preparos() {
  const { usuario, loading } = useAuth();
  const queryClient = useQueryClient();

  // ── List expand ──
  const [expandedId, setExpandedId] = useState<string | null>(null);

  // ── Dialog state ──
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);

  // ── Form fields ──
  const [nome, setNome] = useState("");
  const [rendimento, setRendimento] = useState("");
  const [unidade, setUnidade] = useState("unidade");

  // ── Ingredients ──
  const [itens, setItens] = useState<PreparoItem[]>([]);
  const [insumoSel, setInsumoSel] = useState("");
  const [qtdUsada, setQtdUsada] = useState("");
  const [unidadeInput, setUnidadeInput] = useState(""); // unidade escolhida ao adicionar

  // Retorna as unidades disponíveis para input dado a unidade base do insumo
  const getUnidadesInput = (unidadeBase: string): string[] => {
    if (unidadeBase === "kg")    return ["kg", "g"];
    if (unidadeBase === "litro") return ["litro", "ml"];
    if (unidadeBase === "g")     return ["g"];
    if (unidadeBase === "ml")    return ["ml"];
    return [unidadeBase];
  };

  // Converte quantidade da unidade de input para a unidade base do insumo
  const converterParaBase = (qtd: number, unidadeBase: string, unidadeUsada: string): number => {
    if (unidadeBase === "kg" && unidadeUsada === "g")     return qtd / 1000;
    if (unidadeBase === "litro" && unidadeUsada === "ml") return qtd / 1000;
    return qtd;
  };

  // ── Queries ──
  const { data: preparos = [], isLoading } = useQuery({
    queryKey: ["preparos", usuario?.estabelecimento_id],
    enabled: !!usuario,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("preparos")
        .select("*")
        .eq("estabelecimento_id", usuario!.estabelecimento_id)
        .order("nome");
      if (error) throw error;
      return data as Preparo[];
    },
  });

  const { data: insumos = [] } = useQuery({
    queryKey: ["insumos", usuario?.estabelecimento_id],
    enabled: !!usuario,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("insumos")
        .select("id, nome, unidade_medida, custo_unitario_atual")
        .eq("estabelecimento_id", usuario!.estabelecimento_id)
        .order("nome");
      if (error) throw error;
      return data as Insumo[];
    },
  });

  // Load items when editing a preparo
  const loadItens = async (preparoId: string) => {
    const { data, error } = await supabase
      .from("preparo_itens")
      .select("id, insumo_id, quantidade_usada, insumos(id, nome, unidade_medida, custo_unitario_atual)")
      .eq("preparo_id", preparoId);
    if (error) throw error;
    return (data ?? []).map((d: any) => ({
      id: d.id,
      insumo_id: d.insumo_id,
      quantidade_usada: d.quantidade_usada,
      insumo: d.insumos,
    })) as PreparoItem[];
  };

  // ── Save mutation ──
  const saveMutation = useMutation({
    mutationFn: async () => {
      const rend = parseFloat(rendimento);
      if (!nome.trim()) throw new Error("Informe o nome do preparo");
      if (!rend || rend <= 0) throw new Error("Rendimento deve ser maior que zero");
      if (itens.length === 0) throw new Error("Adicione pelo menos um insumo");

      if (editId) {
        // Update base
        const { error } = await supabase.from("preparos").update({
          nome: nome.trim(),
          rendimento_total: rend,
          unidade_medida: unidade,
        }).eq("id", editId);
        if (error) throw error;

        // Replace items
        await supabase.from("preparo_itens").delete().eq("preparo_id", editId);
        const { error: errItems } = await supabase.from("preparo_itens").insert(
          itens.map(it => ({
            preparo_id: editId,
            insumo_id: it.insumo_id,
            quantidade_usada: it.quantidade_usada,
          }))
        );
        if (errItems) throw errItems;
      } else {
        // Create
        const { data: preparo, error: errPrep } = await supabase.from("preparos").insert({
          estabelecimento_id: usuario!.estabelecimento_id,
          nome: nome.trim(),
          rendimento_total: rend,
          unidade_medida: unidade,
        }).select().single();
        if (errPrep) throw errPrep;

        const { error: errItems } = await supabase.from("preparo_itens").insert(
          itens.map(it => ({
            preparo_id: preparo.id,
            insumo_id: it.insumo_id,
            quantidade_usada: it.quantidade_usada,
          }))
        );
        if (errItems) throw errItems;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["preparos"] });
      toast.success(editId ? "Preparo atualizado" : "Preparo criado");
      resetForm();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  // ── Delete mutation ──
  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("preparos").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["preparos"] });
      toast.success("Preparo excluído");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  // ── Helpers ──
  const resetForm = () => {
    setDialogOpen(false);
    setEditId(null);
    setNome("");
    setRendimento("");
    setUnidade("unidade");
    setItens([]);
    setInsumoSel("");
    setQtdUsada("");
    setUnidadeInput("");
  };

  const openCreate = () => {
    resetForm();
    setDialogOpen(true);
  };

  const openEdit = async (prep: Preparo) => {
    setEditId(prep.id);
    setNome(prep.nome);
    setRendimento(String(prep.rendimento_total));
    setUnidade(prep.unidade_medida);
    setInsumoSel("");
    setQtdUsada("");
    const loaded = await loadItens(prep.id);
    setItens(loaded);
    setDialogOpen(true);
  };

  const addItem = () => {
    if (!insumoSel || !qtdUsada) return;
    const qtd = parseFloat(qtdUsada);
    if (isNaN(qtd) || qtd <= 0) { toast.error("Informe uma quantidade válida"); return; }
    if (itens.some(i => i.insumo_id === insumoSel)) { toast.error("Insumo já adicionado"); return; }
    const ins = insumos.find(i => i.id === insumoSel);
    const unidadeBase = ins?.unidade_medida ?? "unidade";
    const unidadeUsada = unidadeInput || unidadeBase;
    const qtdConvertida = converterParaBase(qtd, unidadeBase, unidadeUsada);
    setItens(prev => [...prev, { insumo_id: insumoSel, quantidade_usada: qtdConvertida, insumo: ins }]);
    setInsumoSel("");
    setQtdUsada("");
    setUnidadeInput("");
  };

  const removeItem = (insumo_id: string) => {
    setItens(prev => prev.filter(i => i.insumo_id !== insumo_id));
  };

  const updateItemQtd = (insumo_id: string, val: string) => {
    const v = parseFloat(val);
    setItens(prev => prev.map(i =>
      i.insumo_id === insumo_id ? { ...i, quantidade_usada: isNaN(v) ? 0 : v } : i
    ));
  };

  // ── Guards ──
  if (loading) return (
    <div className="min-h-screen flex items-center justify-center bg-background">
      <p className="text-muted-foreground">Carregando...</p>
    </div>
  );
  if (!usuario) return <Navigate to="/login" replace />;
  if (usuario.tipo !== "admin") return <Navigate to="/" replace />;

  // ── Derived values for the form ──
  const custoTotalForm = itens.reduce((acc, it) => {
    const ins = insumos.find(i => i.id === it.insumo_id) ?? it.insumo;
    if (!ins) return acc;
    return acc + ins.custo_unitario_atual * it.quantidade_usada;
  }, 0);

  const rendNum = parseFloat(rendimento) || 0;
  const custoUnitForm = rendNum > 0 ? custoTotalForm / rendNum : 0;
  const selectedInsumo = insumos.find(i => i.id === insumoSel);

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b px-4 py-3 flex items-center gap-3">
        <Link to="/configuracoes">
          <Button variant="ghost" size="icon"><ArrowLeft className="h-4 w-4" /></Button>
        </Link>
        <h1 className="text-xl font-bold text-foreground flex-1">Preparos</h1>
        {insumos.length > 0 && (
          <Button size="sm" onClick={openCreate}>
            <Plus className="h-4 w-4 mr-1" /> Novo Preparo
          </Button>
        )}
      </header>

      <div className="max-w-2xl mx-auto p-4 space-y-4">

        {/* ── Empty insumos warning ── */}
        {insumos.length === 0 && (
          <Card className="border-dashed">
            <CardContent className="py-10 flex flex-col items-center gap-3 text-center">
              <AlertCircle className="h-10 w-10 text-muted-foreground" />
              <p className="text-sm font-medium text-foreground">Nenhum insumo cadastrado</p>
              <p className="text-xs text-muted-foreground">
                Cadastre pelo menos um insumo antes de criar um preparo.
              </p>
              <Link to="/configuracoes">
                <Button size="sm" variant="outline">
                  Ir para Configurações → Insumos
                </Button>
              </Link>
            </CardContent>
          </Card>
        )}

        {/* ── List ── */}
        {insumos.length > 0 && (
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                <FlaskConical className="h-4 w-4 text-primary" />
                Preparos Cadastrados
                {preparos.length > 0 && (
                  <Badge variant="secondary" className="ml-1">{preparos.length}</Badge>
                )}
              </CardTitle>
            </CardHeader>
            <CardContent>
              {isLoading ? (
                <p className="text-sm text-muted-foreground text-center py-4">Carregando...</p>
              ) : preparos.length === 0 ? (
                <div className="text-center py-8 space-y-2">
                  <Package className="h-10 w-10 text-muted-foreground mx-auto" />
                  <p className="text-sm text-muted-foreground">Nenhum preparo criado ainda.</p>
                  <p className="text-xs text-muted-foreground">Clique em "Novo Preparo" para começar.</p>
                </div>
              ) : (
                <div className="space-y-1">
                  {preparos.map((prep, i) => {
                    const expanded = expandedId === prep.id;
                    return (
                      <div key={prep.id}>
                        {i > 0 && <Separator className="my-1" />}
                        <div
                          className="py-2 cursor-pointer"
                          onClick={() => setExpandedId(expanded ? null : prep.id)}
                        >
                          <div className="flex items-center gap-3">
                            <FlaskConical className="h-4 w-4 shrink-0 text-primary" />
                            <div className="flex-1 min-w-0">
                              <p className="text-sm font-medium text-foreground">{prep.nome}</p>
                              <p className="text-xs text-muted-foreground">
                                Rendimento: {prep.rendimento_total} {prep.unidade_medida}
                                {" · "}
                                Custo unitário: R$ {prep.custo_unitario_calculado.toFixed(2)}/{prep.unidade_medida}
                              </p>
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                              <span className="text-xs font-semibold text-foreground bg-secondary rounded px-2 py-0.5">
                              R$ {prep.custo_total_calculado.toFixed(2)}
                              </span>
                              {expanded
                                ? <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />
                                : <ChevronRight className="h-3.5 w-3.5 text-muted-foreground" />
                              }
                            </div>
                          </div>
                        </div>

                        {expanded && (
                          <div className="ml-7 mb-2 space-y-2 pb-1">
                            <div className="grid grid-cols-2 gap-2 text-xs bg-muted rounded-md p-2">
                              <div><span className="text-muted-foreground">Unidade:</span> <span className="font-medium">{prep.unidade_medida}</span></div>
                              <div><span className="text-muted-foreground">Rendimento:</span> <span className="font-medium">{prep.rendimento_total} {prep.unidade_medida}</span></div>
                              <div><span className="text-muted-foreground">Custo total:</span> <span className="font-medium">R$ {prep.custo_total_calculado.toFixed(2)}</span></div>
                              <div><span className="text-muted-foreground">Custo unitário:</span> <span className="font-medium">R$ {prep.custo_unitario_calculado.toFixed(2)}/{prep.unidade_medida}</span></div>
                            </div>
                            <div className="flex gap-2">
                              <Button
                                size="sm" variant="outline" className="h-7 text-xs"
                                onClick={(e) => { e.stopPropagation(); openEdit(prep); }}
                              >
                                <Pencil className="h-3 w-3 mr-1" /> Editar
                              </Button>
                              <Button
                                size="sm" variant="destructive" className="h-7 text-xs"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  if (confirm(`Excluir "${prep.nome}"?`)) deleteMutation.mutate(prep.id);
                                }}
                                disabled={deleteMutation.isPending}
                              >
                                <Trash2 className="h-3 w-3 mr-1" /> Excluir
                              </Button>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>
        )}
      </div>

      {/* ═════════════════ Dialog: Criar / Editar Preparo ═════════════════ */}
      <Dialog open={dialogOpen} onOpenChange={(o) => { if (!o) resetForm(); }}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <FlaskConical className="h-4 w-4 text-primary" />
              {editId ? "Editar Preparo" : "Novo Preparo"}
            </DialogTitle>
          </DialogHeader>

          <form
            onSubmit={(e) => { e.preventDefault(); saveMutation.mutate(); }}
            className="space-y-5"
          >
            {/* Nome */}
            <div className="space-y-2">
              <Label>Nome do preparo</Label>
              <Input
                value={nome}
                onChange={e => setNome(e.target.value)}
                placeholder="Ex: Recheio de Frango"
                required
                maxLength={120}
              />
            </div>

            {/* Unidade + Rendimento (unidade primeiro) */}
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label>Unidade de rendimento</Label>
                <Select value={unidade} onValueChange={setUnidade}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {UNIDADES.map(u => (
                      <SelectItem key={u} value={u}>{u}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Rendimento total ({unidade})</Label>
                <Input
                  type="number"
                  step="0.001"
                  min="0.001"
                  value={rendimento}
                  onChange={e => setRendimento(e.target.value)}
                  placeholder={`Ex: 5 ${unidade}`}
                  required
                />
              </div>
            </div>

            <Separator />

            {/* Add ingredient */}
            <div className="rounded-lg border p-3 space-y-3">
              <p className="text-sm font-medium text-foreground">Adicionar insumo</p>
              <div className="space-y-2">
                <Label className="text-xs">Insumo</Label>
                <Select value={insumoSel} onValueChange={(v) => { setInsumoSel(v); setUnidadeInput(""); }}>
                  <SelectTrigger>
                    <SelectValue placeholder="Selecione o insumo" />
                  </SelectTrigger>
                  <SelectContent>
                    {insumos
                      .filter(i => !itens.some(it => it.insumo_id === i.id))
                      .map(i => (
                        <SelectItem key={i.id} value={i.id}>
                          {i.nome} · R$ {i.custo_unitario_atual.toFixed(2)}/{i.unidade_medida}
                        </SelectItem>
                      ))}
                  </SelectContent>
                </Select>
              </div>

              {/* Quantidade + unidade de entrada */}
              <div className="flex gap-2">
                <div className="flex-1 space-y-2">
                  <Label className="text-xs">Quantidade</Label>
                  <Input
                    type="number"
                    step="0.001"
                    min="0.001"
                    value={qtdUsada}
                    onChange={e => setQtdUsada(e.target.value)}
                    placeholder="Ex: 150"
                    onKeyDown={e => { if (e.key === "Enter") { e.preventDefault(); addItem(); } }}
                  />
                </div>

                {/* Seletor de unidade (só aparece se houver mais de uma opção) */}
                {selectedInsumo && (() => {
                  const opts = getUnidadesInput(selectedInsumo.unidade_medida);
                  const currentUnit = unidadeInput || opts[0];
                  if (opts.length === 1) {
                    return (
                      <div className="space-y-2">
                        <Label className="text-xs">Unidade</Label>
                        <div className="flex h-10 items-center rounded-md border bg-muted px-3 text-sm text-muted-foreground">
                          {opts[0]}
                        </div>
                      </div>
                    );
                  }
                  return (
                    <div className="space-y-2">
                      <Label className="text-xs">Unidade</Label>
                      <Select value={currentUnit} onValueChange={setUnidadeInput}>
                        <SelectTrigger className="w-24">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {opts.map(u => <SelectItem key={u} value={u}>{u}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    </div>
                  );
                })()}

                {/* Custo parcial — sempre na unidade base */}
                {insumoSel && qtdUsada && selectedInsumo && (
                  <div className="space-y-2">
                    <Label className="text-xs">Custo parcial</Label>
                    <div className="flex h-10 items-center rounded-md border bg-muted px-3 text-sm font-medium">
                      R$ {(selectedInsumo.custo_unitario_atual * converterParaBase(parseFloat(qtdUsada) || 0, selectedInsumo.unidade_medida, unidadeInput || getUnidadesInput(selectedInsumo.unidade_medida)[0])).toFixed(2)}
                    </div>
                  </div>
                )}
              </div>

              <Button
                type="button"
                size="sm"
                variant="outline"
                className="w-full"
                onClick={addItem}
                disabled={!insumoSel || !qtdUsada}
              >
                <Plus className="h-3.5 w-3.5 mr-1" /> Adicionar
              </Button>
            </div>

            {/* Ingredient list */}
            {itens.length > 0 && (
              <div className="space-y-2">
                <p className="text-sm font-medium text-foreground">Insumos do preparo</p>
                {itens.map((it) => {
                  const ins = insumos.find(i => i.id === it.insumo_id) ?? it.insumo;
                  const custoP = ins ? ins.custo_unitario_atual * it.quantidade_usada : 0;
                  return (
                    <div key={it.insumo_id} className="flex items-center gap-2 text-sm">
                      <div className="flex-1 min-w-0">
                        <p className="font-medium text-foreground truncate">{ins?.nome ?? "—"}</p>
                        <p className="text-xs text-muted-foreground">R$ {custoP.toFixed(2)}</p>
                      </div>
                      <Input
                        type="number"
                        step="0.001"
                        min="0.001"
                        value={String(it.quantidade_usada)}
                        onChange={e => updateItemQtd(it.insumo_id, e.target.value)}
                        className="w-24 h-8 text-sm"
                      />
                      <span className="text-xs text-muted-foreground w-10 shrink-0">
                        {ins?.unidade_medida}
                      </span>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7 shrink-0"
                        onClick={() => removeItem(it.insumo_id)}
                      >
                        <Trash2 className="h-3.5 w-3.5 text-destructive" />
                      </Button>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Cost summary */}
            {itens.length > 0 && (
              <>
                <Separator />
                <div className="bg-muted rounded-md p-3 space-y-1 text-sm">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Custo total do preparo</span>
                    <span className="font-semibold text-foreground">R$ {custoTotalForm.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Rendimento</span>
                    <span className="font-semibold text-foreground">
                      {rendNum > 0 ? `${rendNum} ${unidade}` : "—"}
                    </span>
                  </div>
                  <Separator />
                  <div className="flex justify-between">
                    <span className="text-muted-foreground font-medium">Custo por {unidade}</span>
                    <span className="font-bold text-foreground">
                      {rendNum > 0 ? `R$ ${custoUnitForm.toFixed(2)}` : "—"}
                    </span>
                  </div>
                </div>
              </>
            )}

            <Button
              type="submit"
              className="w-full"
              disabled={saveMutation.isPending}
            >
              {saveMutation.isPending ? "Salvando..." : editId ? "Salvar alterações" : "Criar Preparo"}
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
