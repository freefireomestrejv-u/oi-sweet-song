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
  FlaskConical, AlertCircle, Package, Play, AlertTriangle,
} from "lucide-react";

// ─── Types ────────────────────────────────────────────────────────────────────

type Insumo = {
  id: string;
  nome: string;
  unidade_medida: string;
  custo_unitario_atual: number;
  estoque_atual: number;
  controla_estoque: boolean;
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
  estoque_atual: number;
  criado_em: string;
};

const UNIDADES = ["g", "kg", "ml", "litro", "unidade", "porção"];

// ─── Helpers ─────────────────────────────────────────────────────────────────

/** Opções de unidade de entrada dado a unidade BASE do insumo (g, ml, unidade) */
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
function formatQtdDisplay(qtd: number, unidade: string): string {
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

// ─── Component ───────────────────────────────────────────────────────────────

export default function Preparos() {
  const { usuario, loading } = useAuth();
  const queryClient = useQueryClient();

  // ── List expand ──
  const [expandedId, setExpandedId] = useState<string | null>(null);

  // ── Dialog: Criar / Editar ──
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [isEditingRecipe, setIsEditingRecipe] = useState(false); // editar receita de preparo existente

  // ── Form fields ──
  const [nome, setNome] = useState("");
  const [rendimento, setRendimento] = useState("");
  const [unidade, setUnidade] = useState("unidade");
  const [qtdProducaoInicial, setQtdProducaoInicial] = useState(""); // para novo preparo

  // ── Ingredients ──
  const [itens, setItens] = useState<PreparoItem[]>([]);
  const [insumoSel, setInsumoSel] = useState("");
  const [qtdUsada, setQtdUsada] = useState("");
  const [unidadeInput, setUnidadeInput] = useState("");

  // ── Dialog: Produzir Mais ──
  const [produzirOpen, setProduzirOpen] = useState(false);
  const [produzirPreparoId, setProduzirPreparoId] = useState<string | null>(null);
  const [produzirPreparo, setProduzirPreparo] = useState<Preparo | null>(null);
  const [qtdProduzir, setQtdProduzir] = useState("");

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
        .select("id, nome, unidade_medida, custo_unitario_atual, estoque_atual, controla_estoque")
        .eq("estabelecimento_id", usuario!.estabelecimento_id)
        .order("nome");
      if (error) throw error;
      return data as Insumo[];
    },
  });

  // Load items when editing
  const loadItens = async (preparoId: string) => {
    const { data, error } = await supabase
      .from("preparo_itens")
      .select("id, insumo_id, quantidade_usada, insumos(id, nome, unidade_medida, custo_unitario_atual, estoque_atual, controla_estoque)")
      .eq("preparo_id", preparoId);
    if (error) throw error;
    return (data ?? []).map((d: any) => ({
      id: d.id,
      insumo_id: d.insumo_id,
      quantidade_usada: d.quantidade_usada,
      insumo: d.insumos,
    })) as PreparoItem[];
  };

  // ── Save mutation (criar novo preparo COM produção inicial) ──
  const saveMutation = useMutation({
    mutationFn: async () => {
      const rend = parseFloat(rendimento);
      const qtdInicial = parseFloat(qtdProducaoInicial);

      if (!nome.trim()) throw new Error("Informe o nome do preparo");
      if (!rend || rend <= 0) throw new Error("Rendimento base deve ser maior que zero");
      if (itens.length === 0) throw new Error("Adicione pelo menos um insumo");
      if (!editId) {
        // Novo preparo: produção inicial obrigatória
        if (!qtdInicial || qtdInicial <= 0) throw new Error("Informe a quantidade a produzir");
      }

      if (editId && isEditingRecipe) {
        // ── Editar somente a receita (não afeta produções passadas) ──
        const { error } = await supabase.from("preparos").update({
          nome: nome.trim(),
          rendimento_total: rend,
          unidade_medida: unidade,
        }).eq("id", editId);
        if (error) throw error;

        await supabase.from("preparo_itens").delete().eq("preparo_id", editId);
        const { error: errItems } = await supabase.from("preparo_itens").insert(
          itens.map(it => ({ preparo_id: editId, insumo_id: it.insumo_id, quantidade_usada: it.quantidade_usada }))
        );
        if (errItems) throw errItems;
      } else {
        // ── Criar novo preparo ──
        const { data: preparo, error: errPrep } = await supabase.from("preparos").insert({
          estabelecimento_id: usuario!.estabelecimento_id,
          nome: nome.trim(),
          rendimento_total: rend,
          unidade_medida: unidade,
        }).select().single();
        if (errPrep) throw errPrep;

        const { error: errItems } = await supabase.from("preparo_itens").insert(
          itens.map(it => ({ preparo_id: preparo.id, insumo_id: it.insumo_id, quantidade_usada: it.quantidade_usada }))
        );
        if (errItems) throw errItems;

        // Executar produção inicial atomicamente
        const { data: result, error: errProd } = await supabase
          .rpc("executar_producao_preparo", {
            p_preparo_id: preparo.id,
            p_quantidade: qtdInicial,
            p_usuario_id: usuario!.id,
          } as any);
        if (errProd) {
          // Rollback manual: deletar o preparo criado
          await supabase.from("preparos").delete().eq("id", preparo.id);
          throw new Error(errProd.message);
        }
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["preparos"] });
      queryClient.invalidateQueries({ queryKey: ["insumos"] });
      toast.success(editId && isEditingRecipe ? "Receita atualizada" : "Preparo criado com produção registrada!");
      resetForm();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  // ── Produzir Mais mutation ──
  const produzirMaisMutation = useMutation({
    mutationFn: async ({ preparoId, quantidade, usuarioId }: { preparoId: string; quantidade: number; usuarioId: string }) => {
      const { error } = await supabase.rpc("executar_producao_preparo", {
        p_preparo_id: preparoId,
        p_quantidade: quantidade,
        p_usuario_id: usuarioId,
      } as any);
      if (error) throw new Error(error.message);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["preparos"] });
      queryClient.invalidateQueries({ queryKey: ["insumos"] });
      toast.success("Produção registrada com sucesso!");
      setProduzirOpen(false);
      setQtdProduzir("");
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
    setIsEditingRecipe(false);
    setNome("");
    setRendimento("");
    setUnidade("unidade");
    setQtdProducaoInicial("");
    setItens([]);
    setInsumoSel("");
    setQtdUsada("");
    setUnidadeInput("");
  };

  const openCreate = () => {
    resetForm();
    setDialogOpen(true);
  };

  const openEditRecipe = async (prep: Preparo) => {
    setEditId(prep.id);
    setIsEditingRecipe(true);
    setNome(prep.nome);
    setRendimento(String(prep.rendimento_total));
    setUnidade(prep.unidade_medida);
    setQtdProducaoInicial("");
    setInsumoSel("");
    setQtdUsada("");
    const loaded = await loadItens(prep.id);
    setItens(loaded);
    setDialogOpen(true);
  };

  const openProduzirMais = (prep: Preparo) => {
    setProduzirPreparoId(prep.id);
    setProduzirPreparo(prep);
    setQtdProduzir("");
    setProduzirOpen(true);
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

  const removeItem = (insumo_id: string) => setItens(prev => prev.filter(i => i.insumo_id !== insumo_id));

  const updateItemQtd = (insumo_id: string, val: string) => {
    const v = parseFloat(val);
    setItens(prev => prev.map(i =>
      i.insumo_id === insumo_id ? { ...i, quantidade_usada: isNaN(v) ? 0 : v } : i
    ));
  };

  // ── Preview: what can be produced with current stock ──
  const calcMaxProducao = (items: PreparoItem[], rend: number): number => {
    if (!items.length || rend <= 0) return 0;
    let maxFactor = Infinity;
    for (const it of items) {
      const ins = insumos.find(i => i.id === it.insumo_id) ?? it.insumo;
      if (!ins || !ins.controla_estoque) continue;
      const qtdPorRend = it.quantidade_usada / rend;
      if (qtdPorRend > 0) maxFactor = Math.min(maxFactor, ins.estoque_atual / qtdPorRend);
    }
    return maxFactor === Infinity ? Infinity : maxFactor;
  };

  // ── Guards ──
  if (loading) return (
    <div className="min-h-screen flex items-center justify-center bg-background">
      <p className="text-muted-foreground">Carregando...</p>
    </div>
  );
  if (!usuario) return <Navigate to="/login" replace />;
  if (usuario.tipo !== "admin") return <Navigate to="/" replace />;

  // ── Derived values for form ──
  const custoTotalForm = itens.reduce((acc, it) => {
    const ins = insumos.find(i => i.id === it.insumo_id) ?? it.insumo;
    return acc + (ins?.custo_unitario_atual ?? 0) * it.quantidade_usada;
  }, 0);
  const rendNum = parseFloat(rendimento) || 0;
  const custoUnitForm = rendNum > 0 ? custoTotalForm / rendNum : 0;
  const selectedInsumo = insumos.find(i => i.id === insumoSel);

  // Preview for "Produzir Mais"
  const qtdProdNum = parseFloat(qtdProduzir) || 0;
  const fatorProd = produzirPreparo && produzirPreparo.rendimento_total > 0
    ? qtdProdNum / produzirPreparo.rendimento_total : 0;

  // Preview: insumos necessários para a produção solicitada
  const insumosNecessarios = produzirPreparoId ? [] : [];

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
                <Button size="sm" variant="outline">Ir para Configurações → Insumos</Button>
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
                    const estoqueAtual = Number(prep.estoque_atual ?? 0);
                    const estoqueAlerta = estoqueAtual < prep.rendimento_total * 0.5;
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
                              <div className="flex items-center gap-2 flex-wrap">
                                <p className="text-xs text-muted-foreground">
                                  Estoque: {formatQtdDisplay(estoqueAtual, prep.unidade_medida)}
                                </p>
                                {estoqueAlerta && (
                                  <span className="text-xs text-destructive flex items-center gap-0.5">
                                    <AlertTriangle className="h-3 w-3" /> baixo
                                  </span>
                                )}
                              </div>
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                              <span className="text-xs font-semibold text-foreground bg-secondary rounded px-2 py-0.5">
                                R$ {Number(prep.custo_unitario_calculado).toFixed(2)}/{prep.unidade_medida}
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
                              <div><span className="text-muted-foreground">Unidade base:</span> <span className="font-medium">{prep.unidade_medida}</span></div>
                              <div><span className="text-muted-foreground">Rendimento base:</span> <span className="font-medium">{formatQtdDisplay(prep.rendimento_total, prep.unidade_medida)}</span></div>
                              <div><span className="text-muted-foreground">Estoque atual:</span> <span className={`font-medium ${estoqueAlerta ? "text-destructive" : ""}`}>{formatQtdDisplay(estoqueAtual, prep.unidade_medida)}</span></div>
                              <div><span className="text-muted-foreground">Custo unitário:</span> <span className="font-medium">R$ {Number(prep.custo_unitario_calculado).toFixed(4)}/{prep.unidade_medida}</span></div>
                            </div>
                            <div className="flex flex-wrap gap-2">
                              <Button
                                size="sm" variant="default" className="gap-1 whitespace-nowrap"
                                onClick={(e) => { e.stopPropagation(); openProduzirMais(prep); }}
                              >
                                <Play className="h-3.5 w-3.5 shrink-0" /> Produzir Mais
                              </Button>
                              <Button
                                size="sm" variant="outline" className="gap-1 whitespace-nowrap"
                                onClick={(e) => { e.stopPropagation(); openEditRecipe(prep); }}
                              >
                                <Pencil className="h-3.5 w-3.5 shrink-0" /> Editar Receita
                              </Button>
                              <Button
                                size="sm" variant="destructive" className="gap-1 whitespace-nowrap"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  if (confirm(`Excluir "${prep.nome}"? Esta ação não pode ser desfeita.`)) deleteMutation.mutate(prep.id);
                                }}
                                disabled={deleteMutation.isPending}
                              >
                                <Trash2 className="h-3.5 w-3.5 shrink-0" /> Excluir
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

      {/* ═══════════════════ Dialog: Criar / Editar Receita ═══════════════════ */}
      <Dialog open={dialogOpen} onOpenChange={(o) => { if (!o) resetForm(); }}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <FlaskConical className="h-4 w-4 text-primary" />
              {isEditingRecipe ? "Editar Receita do Preparo" : "Novo Preparo"}
            </DialogTitle>
          </DialogHeader>

          {isEditingRecipe && (
            <div className="flex items-start gap-2 bg-destructive/10 border border-destructive/20 rounded-md px-3 py-2 text-xs text-destructive">
              <AlertTriangle className="h-3.5 w-3.5 shrink-0 mt-0.5" />
              <p>Alterações na receita afetarão apenas produções futuras. Produções já realizadas não serão alteradas.</p>
            </div>
          )}

          <form onSubmit={(e) => { e.preventDefault(); saveMutation.mutate(); }} className="space-y-5">
            {/* Nome */}
            <div className="space-y-2">
              <Label>Nome do preparo</Label>
              <Input
                value={nome}
                onChange={e => setNome(e.target.value)}
                placeholder="Ex: Recheio de Frango"
                required maxLength={120}
              />
            </div>

            {/* Unidade + Rendimento */}
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label>Unidade de rendimento</Label>
                <Select value={unidade} onValueChange={setUnidade}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {UNIDADES.map(u => <SelectItem key={u} value={u}>{u}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Rendimento base ({unidade})</Label>
                <Input
                  type="number" step="0.001" min="0.001"
                  value={rendimento}
                  onChange={e => setRendimento(e.target.value)}
                  placeholder={`Ex: 5 ${unidade}`}
                  required
                />
              </div>
            </div>

            {/* Produção inicial (somente ao criar) */}
            {!isEditingRecipe && (
              <div className="space-y-2 rounded-lg border border-primary/30 bg-primary/5 p-3">
                <Label className="text-sm font-semibold text-primary">
                  Produção inicial ({unidade})
                </Label>
                <p className="text-xs text-muted-foreground">
                  Informe a quantidade que você já produziu. Os insumos serão debitados automaticamente.
                </p>
                <Input
                  type="number" step="0.001" min="0.001"
                  value={qtdProducaoInicial}
                  onChange={e => setQtdProducaoInicial(e.target.value)}
                  placeholder={`Ex: 5 ${unidade}`}
                  required
                />
                {itens.length > 0 && rendNum > 0 && qtdProducaoInicial && (
                  <div className="text-xs text-muted-foreground mt-1 space-y-0.5">
                    <p className="font-medium">Insumos que serão debitados:</p>
                    {itens.map(it => {
                      const ins = insumos.find(i => i.id === it.insumo_id) ?? it.insumo;
                      const fator = (parseFloat(qtdProducaoInicial) || 0) / rendNum;
                      const qtdNec = it.quantidade_usada * fator;
                      const semEstoque = ins?.controla_estoque && (ins?.estoque_atual ?? 0) < qtdNec;
                      return (
                        <p key={it.insumo_id} className={semEstoque ? "text-destructive" : ""}>
                          • {ins?.nome ?? "?"}: {ins ? formatQtdDisplay(qtdNec, ins.unidade_medida) : qtdNec.toFixed(3)}
                          {semEstoque && ins && ` (disponível: ${formatQtdDisplay(ins.estoque_atual, ins.unidade_medida)})`}
                        </p>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            <Separator />

            {/* Add ingredient */}
            <div className="rounded-lg border p-3 space-y-3">
              <p className="text-sm font-medium text-foreground">Adicionar insumo</p>
              <div className="space-y-2">
                <Label className="text-xs">Insumo</Label>
                <Select value={insumoSel} onValueChange={(v) => { setInsumoSel(v); setUnidadeInput(""); }}>
                  <SelectTrigger><SelectValue placeholder="Selecione o insumo" /></SelectTrigger>
                  <SelectContent>
                    {insumos
                      .filter(i => !itens.some(it => it.insumo_id === i.id))
                      .map(i => (
                        <SelectItem key={i.id} value={i.id}>
                          {i.nome} · R$ {i.custo_unitario_atual.toFixed(2)}/{i.unidade_medida}
                          {i.controla_estoque ? ` (est: ${Number(i.estoque_atual).toFixed(2)})` : ""}
                        </SelectItem>
                      ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="flex gap-2">
                <div className="flex-1 space-y-2">
                  <Label className="text-xs">Quantidade</Label>
                  <Input
                    type="number" step="0.001" min="0.001"
                    value={qtdUsada}
                    onChange={e => setQtdUsada(e.target.value)}
                    placeholder="Ex: 150"
                    onKeyDown={e => { if (e.key === "Enter") { e.preventDefault(); addItem(); } }}
                  />
                </div>

                {selectedInsumo && (() => {
                  const opts = getUnidadesInput(selectedInsumo.unidade_medida);
                  const currentUnit = unidadeInput || opts[0];
                  if (opts.length === 1) {
                    return (
                      <div className="space-y-2">
                        <Label className="text-xs">Unidade</Label>
                        <div className="flex h-10 items-center rounded-md border bg-muted px-3 text-sm text-muted-foreground">{opts[0]}</div>
                      </div>
                    );
                  }
                  return (
                    <div className="space-y-2">
                      <Label className="text-xs">Unidade</Label>
                      <Select value={currentUnit} onValueChange={setUnidadeInput}>
                        <SelectTrigger className="w-24"><SelectValue /></SelectTrigger>
                        <SelectContent>
                          {opts.map(u => <SelectItem key={u} value={u}>{u}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    </div>
                  );
                })()}

                {insumoSel && qtdUsada && selectedInsumo && (
                  <div className="space-y-2">
                    <Label className="text-xs">Custo parcial</Label>
                    <div className="flex h-10 items-center rounded-md border bg-muted px-3 text-sm font-medium whitespace-nowrap">
                      R$ {(selectedInsumo.custo_unitario_atual * converterParaBase(parseFloat(qtdUsada) || 0, selectedInsumo.unidade_medida, unidadeInput || getUnidadesInput(selectedInsumo.unidade_medida)[0])).toFixed(2)}
                    </div>
                  </div>
                )}
              </div>

              <Button
                type="button" size="sm" variant="outline" className="w-full"
                onClick={addItem} disabled={!insumoSel || !qtdUsada}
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
                  const custoP = (ins?.custo_unitario_atual ?? 0) * it.quantidade_usada;
                  return (
                    <div key={it.insumo_id} className="flex items-center gap-2 text-sm">
                      <div className="flex-1 min-w-0">
                        <p className="font-medium text-foreground truncate">{ins?.nome ?? "—"}</p>
                        <p className="text-xs text-muted-foreground">R$ {custoP.toFixed(2)}</p>
                      </div>
                      <Input
                        type="number" step="0.001" min="0.001"
                        value={String(it.quantidade_usada)}
                        onChange={e => updateItemQtd(it.insumo_id, e.target.value)}
                        className="w-24 h-8 text-sm"
                      />
                      <span className="text-xs text-muted-foreground w-10 shrink-0">{ins?.unidade_medida}</span>
                      <Button type="button" variant="ghost" size="icon" className="h-7 w-7 shrink-0" onClick={() => removeItem(it.insumo_id)}>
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
                    <span className="text-muted-foreground">Custo total (receita base)</span>
                    <span className="font-semibold text-foreground">R$ {custoTotalForm.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Rendimento base</span>
                    <span className="font-semibold text-foreground">{rendNum > 0 ? `${rendNum} ${unidade}` : "—"}</span>
                  </div>
                  <Separator />
                  <div className="flex justify-between">
                    <span className="text-muted-foreground font-medium">Custo por {unidade || "un"}</span>
                    <span className="font-bold text-foreground">
                      {rendNum > 0 ? `R$ ${custoUnitForm.toFixed(2)}` : "—"}
                    </span>
                  </div>
                </div>
              </>
            )}

            <Button type="submit" className="w-full" disabled={saveMutation.isPending}>
              {saveMutation.isPending
                ? "Salvando..."
                : isEditingRecipe
                  ? "Salvar alterações na receita"
                  : "Salvar e Produzir"}
            </Button>
          </form>
        </DialogContent>
      </Dialog>

      {/* ═══════════════════ Dialog: Produzir Mais ════════════════════════════ */}
      <Dialog open={produzirOpen} onOpenChange={(o) => { if (!o) { setProduzirOpen(false); setQtdProduzir(""); } }}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Play className="h-4 w-4 text-primary" />
              Produzir Mais: {produzirPreparo?.nome}
            </DialogTitle>
          </DialogHeader>

          {produzirPreparo && (
            <div className="space-y-4">
              <div className="bg-muted rounded-md p-3 text-xs space-y-1">
                <p><span className="text-muted-foreground">Estoque atual:</span> <span className="font-semibold">{formatQtdDisplay(Number(produzirPreparo.estoque_atual), produzirPreparo.unidade_medida)}</span></p>
                <p><span className="text-muted-foreground">Rendimento base da receita:</span> <span className="font-semibold">{formatQtdDisplay(produzirPreparo.rendimento_total, produzirPreparo.unidade_medida)}</span></p>
              </div>

              <div className="space-y-2">
                <Label>Quantidade a produzir ({produzirPreparo.unidade_medida})</Label>
                <Input
                  type="number" step="0.001" min="0.001"
                  value={qtdProduzir}
                  onChange={e => setQtdProduzir(e.target.value)}
                  placeholder={`Ex: ${produzirPreparo.rendimento_total}`}
                  autoFocus
                />
              </div>

              {/* Preview dos insumos necessários */}
              {qtdProdNum > 0 && produzirPreparo.rendimento_total > 0 && (
                <div className="rounded-md border p-3 space-y-1.5 text-xs">
                  <p className="font-medium text-foreground">Insumos necessários:</p>
                  <InsumoPreview
                    preparoId={produzirPreparoId!}
                    qtdProduzir={qtdProdNum}
                    rendimentoBase={produzirPreparo.rendimento_total}
                    insumos={insumos}
                  />
                </div>
              )}

              <Button
                className="w-full"
                onClick={() => {
                  if (!qtdProdNum || qtdProdNum <= 0) { toast.error("Informe uma quantidade válida"); return; }
                  produzirMaisMutation.mutate({
                    preparoId: produzirPreparoId!,
                    quantidade: qtdProdNum,
                    usuarioId: usuario!.id,
                  });
                }}
                disabled={produzirMaisMutation.isPending || !qtdProduzir}
              >
                {produzirMaisMutation.isPending ? "Produzindo..." : "Confirmar Produção"}
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

// ─── Sub-component: Preview dos insumos para produção ────────────────────────

function InsumoPreview({
  preparoId, qtdProduzir, rendimentoBase, insumos
}: {
  preparoId: string;
  qtdProduzir: number;
  rendimentoBase: number;
  insumos: Insumo[];
}) {
  const fator = qtdProduzir / rendimentoBase;

  const { data: items = [] } = useQuery({
    queryKey: ["preparo-itens-preview", preparoId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("preparo_itens")
        .select("insumo_id, quantidade_usada")
        .eq("preparo_id", preparoId);
      if (error) throw error;
      return data;
    },
  });

  if (!items.length) return <p className="text-muted-foreground">Nenhum insumo carregado.</p>;

  return (
    <>
      {items.map((it) => {
        const ins = insumos.find(i => i.id === it.insumo_id);
        const qtdNec = it.quantidade_usada * fator;
        const semEstoque = ins?.controla_estoque && (ins?.estoque_atual ?? 0) < qtdNec;
        return (
          <div key={it.insumo_id} className={`flex justify-between ${semEstoque ? "text-destructive" : "text-foreground"}`}>
            <span>{ins?.nome ?? it.insumo_id}</span>
            <span className="font-medium">
              {ins ? formatQtdDisplay(qtdNec, ins.unidade_medida) : `${qtdNec.toFixed(3)}`}
              {semEstoque && ins && ` ⚠ (disp: ${formatQtdDisplay(ins.estoque_atual, ins.unidade_medida)})`}
            </span>
          </div>
        );
      })}
    </>
  );
}
