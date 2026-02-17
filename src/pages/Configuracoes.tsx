import { useState } from "react";
import { useAuth } from "@/hooks/useAuth";
import { Navigate, Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Separator } from "@/components/ui/separator";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { toast } from "sonner";
import {
  ArrowLeft, Plus, Pencil, AlertTriangle, CheckCircle, XCircle,
  ShoppingCart, Package, ChevronDown, ChevronRight, Boxes, Scale, Settings,
  FlaskConical,
} from "lucide-react";

// ─── Types ───────────────────────────────────────────────────────────────────

type Insumo = {
  id: string;
  nome: string;
  unidade_medida: string;
  custo_unitario_atual: number;
  estoque_atual: number;
  estoque_minimo: number;
  controla_estoque: boolean;
};

const UNIDADES = ["g", "kg", "ml", "litro", "unidade"];

function calcMediaPonderada(
  estoqueAtual: number,
  custoAtual: number,
  qtdComprada: number,
  valorTotal: number,
): number {
  const totalQtd = estoqueAtual + qtdComprada;
  if (totalQtd <= 0) return 0;
  if (estoqueAtual <= 0) return valorTotal / qtdComprada;
  return (estoqueAtual * custoAtual + valorTotal) / totalQtd;
}

// ─── Main ────────────────────────────────────────────────────────────────────

export default function Configuracoes() {
  const { usuario, loading } = useAuth();
  const queryClient = useQueryClient();

  // ── Geral ──
  const { data: estabelecimento, isLoading: loadingEstab } = useQuery({
    queryKey: ["estabelecimento", usuario?.estabelecimento_id],
    enabled: !!usuario,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("estabelecimentos")
        .select("*")
        .eq("id", usuario!.estabelecimento_id)
        .single();
      if (error) throw error;
      return data;
    },
  });

  const updateEstabMutation = useMutation({
    mutationFn: async (estilo: string) => {
      const { error } = await supabase
        .from("estabelecimentos")
        .update({ estilo_comanda: estilo })
        .eq("id", usuario!.estabelecimento_id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["estabelecimento"] });
      toast.success("Configuração salva");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  // ── Insumos: list ──
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const { data: insumos = [], isLoading: loadingInsumos } = useQuery({
    queryKey: ["insumos", usuario?.estabelecimento_id],
    enabled: !!usuario,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("insumos")
        .select("*")
        .eq("estabelecimento_id", usuario!.estabelecimento_id)
        .order("nome");
      if (error) throw error;
      return data as Insumo[];
    },
  });

  const { data: dependencias = {} } = useQuery({
    queryKey: ["insumo-dependencias", usuario?.estabelecimento_id],
    enabled: !!usuario,
    queryFn: async () => {
      const prodIds = await supabase
        .from("produtos")
        .select("id")
        .eq("estabelecimento_id", usuario!.estabelecimento_id)
        .eq("ativo", true)
        .then(r => r.data?.map(p => p.id) ?? []);
      if (prodIds.length === 0) return {};
      const { data, error } = await supabase
        .from("produto_insumos")
        .select("insumo_id, produtos(nome)")
        .in("produto_id", prodIds);
      if (error) return {};
      const map: Record<string, string[]> = {};
      for (const row of (data ?? [])) {
        if (!map[row.insumo_id]) map[row.insumo_id] = [];
        const nomeProd = (row.produtos as any)?.nome;
        if (nomeProd) map[row.insumo_id].push(nomeProd);
      }
      return map;
    },
  });

  // ── Insumos: cadastro/edição ──
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [nome, setNome] = useState("");
  const [unidade, setUnidade] = useState("unidade");
  const [novoQtdTotal, setNovoQtdTotal] = useState("");
  const [novoValorTotal, setNovoValorTotal] = useState("");
  const [estoqueMinimo, setEstoqueMinimo] = useState("0");
  const [controlaEstoque, setControlaEstoque] = useState(true);

  // ── Insumos: reposição ──
  const [reposicaoOpen, setReposicaoOpen] = useState(false);
  const [reposicaoInsumo, setReposicaoInsumo] = useState<Insumo | null>(null);
  const [repQtdTotal, setRepQtdTotal] = useState("");
  const [repValorTotal, setRepValorTotal] = useState("");

  const saveMutation = useMutation({
    mutationFn: async () => {
      const qtd = parseFloat(novoQtdTotal);
      const valor = parseFloat(novoValorTotal);
      if (editId) {
        const { error } = await supabase.from("insumos").update({
          nome,
          unidade_medida: unidade,
          estoque_minimo: parseFloat(estoqueMinimo) || 0,
          controla_estoque: controlaEstoque,
        }).eq("id", editId);
        if (error) throw error;
      } else {
        if (!qtd || qtd <= 0) throw new Error("Informe uma quantidade válida");
        if (!valor || valor <= 0) throw new Error("Informe um valor pago válido");
        const custoUnitario = valor / qtd;
        const { data: insumo, error: errInsumo } = await supabase.from("insumos").insert({
          estabelecimento_id: usuario!.estabelecimento_id,
          nome,
          unidade_medida: unidade,
          custo_unitario_atual: custoUnitario,
          estoque_atual: qtd,
          estoque_minimo: parseFloat(estoqueMinimo) || 0,
          controla_estoque: controlaEstoque,
        }).select().single();
        if (errInsumo) throw errInsumo;
        const { error: errCompra } = await supabase.from("compras_insumos").insert({
          insumo_id: insumo.id,
          estabelecimento_id: usuario!.estabelecimento_id,
          quantidade_por_unidade_compra: qtd,
          valor_pago_por_unidade_compra: valor,
          quantidade_comprada: 1,
          custo_unitario_calculado: custoUnitario,
          estoque_adicionado: qtd,
          usuario_id: usuario!.id,
        });
        if (errCompra) throw errCompra;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["insumos"] });
      queryClient.invalidateQueries({ queryKey: ["produtos"] });
      toast.success(editId ? "Insumo atualizado" : "Insumo cadastrado");
      resetInsumoForm();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const reposicaoMutation = useMutation({
    mutationFn: async () => {
      if (!reposicaoInsumo) return;
      const qtd = parseFloat(repQtdTotal);
      const valor = parseFloat(repValorTotal);
      if (!qtd || qtd <= 0) throw new Error("Informe uma quantidade válida");
      if (!valor || valor <= 0) throw new Error("Informe um valor total válido");
      const novoCusto = calcMediaPonderada(
        reposicaoInsumo.estoque_atual,
        reposicaoInsumo.custo_unitario_atual,
        qtd, valor,
      );
      const { error: errUpd } = await supabase.from("insumos").update({
        custo_unitario_atual: novoCusto,
        estoque_atual: reposicaoInsumo.estoque_atual + qtd,
      }).eq("id", reposicaoInsumo.id);
      if (errUpd) throw errUpd;
      const { error: errComp } = await supabase.from("compras_insumos").insert({
        insumo_id: reposicaoInsumo.id,
        estabelecimento_id: usuario!.estabelecimento_id,
        quantidade_por_unidade_compra: qtd,
        valor_pago_por_unidade_compra: valor,
        quantidade_comprada: 1,
        custo_unitario_calculado: novoCusto,
        estoque_adicionado: qtd,
        usuario_id: usuario!.id,
      });
      if (errComp) throw errComp;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["insumos"] });
      queryClient.invalidateQueries({ queryKey: ["produtos"] });
      queryClient.invalidateQueries({ queryKey: ["custos-insumos-produtos"] });
      toast.success("Estoque reposto · Custo dos produtos recalculado");
      setReposicaoOpen(false);
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const resetInsumoForm = () => {
    setDialogOpen(false);
    setEditId(null);
    setNome("");
    setUnidade("unidade");
    setNovoQtdTotal("");
    setNovoValorTotal("");
    setEstoqueMinimo("0");
    setControlaEstoque(true);
  };

  const openEdit = (ins: Insumo) => {
    setEditId(ins.id);
    setNome(ins.nome);
    setUnidade(ins.unidade_medida);
    setEstoqueMinimo(String(ins.estoque_minimo));
    setControlaEstoque(ins.controla_estoque);
    setNovoQtdTotal("");
    setNovoValorTotal("");
    setDialogOpen(true);
  };

  const openReposicao = (ins: Insumo) => {
    setReposicaoInsumo(ins);
    setRepQtdTotal("");
    setRepValorTotal("");
    setReposicaoOpen(true);
  };

  // ── Guards ──
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <p className="text-muted-foreground">Carregando...</p>
      </div>
    );
  }
  if (!usuario) return <Navigate to="/login" replace />;
  if (usuario.tipo !== "admin") return <Navigate to="/" replace />;

  // ── Insumos helpers ──
  const getStatus = (ins: Insumo) => {
    if (!ins.controla_estoque) return "ok";
    if (ins.estoque_atual <= 0) return "critico";
    if (ins.estoque_atual <= ins.estoque_minimo) return "baixo";
    return "ok";
  };
  const statusConfig = {
    ok:      { label: "Normal",  Icon: CheckCircle,   cls: "text-[hsl(142,71%,45%)]",  badgeCls: "bg-[hsl(142,71%,45%)]/10 text-[hsl(142,71%,35%)] border-[hsl(142,71%,45%)]/20" },
    baixo:   { label: "Atenção", Icon: AlertTriangle, cls: "text-[hsl(45,93%,47%)]",   badgeCls: "bg-[hsl(45,93%,47%)]/10 text-[hsl(45,93%,30%)] border-[hsl(45,93%,47%)]/20" },
    critico: { label: "Crítico", Icon: XCircle,       cls: "text-destructive",           badgeCls: "bg-destructive/10 text-destructive border-destructive/20" },
  };
  const stats = {
    ok: insumos.filter(i => getStatus(i) === "ok").length,
    baixo: insumos.filter(i => getStatus(i) === "baixo").length,
    critico: insumos.filter(i => getStatus(i) === "critico").length,
  };

  const novoQtdNum = parseFloat(novoQtdTotal) || 0;
  const novoValorNum = parseFloat(novoValorTotal) || 0;
  const novoCustoPreview = novoQtdNum > 0 && novoValorNum > 0 ? novoValorNum / novoQtdNum : null;

  const repQtdNum = parseFloat(repQtdTotal) || 0;
  const repValorNum = parseFloat(repValorTotal) || 0;
  const repMediaPonderada = repQtdNum > 0 && repValorNum > 0 && reposicaoInsumo
    ? calcMediaPonderada(reposicaoInsumo.estoque_atual, reposicaoInsumo.custo_unitario_atual, repQtdNum, repValorNum)
    : null;

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b px-4 py-3 flex items-center gap-3">
        <Link to="/">
          <Button variant="ghost" size="icon">
            <ArrowLeft className="h-4 w-4" />
          </Button>
        </Link>
        <h1 className="text-xl font-bold text-foreground">Configurações</h1>
      </header>

      <div className="max-w-2xl mx-auto p-4">
        <Tabs defaultValue="geral">
          <TabsList className="w-full mb-4">
            <TabsTrigger value="geral" className="flex-1 flex items-center gap-1.5">
              <Settings className="h-3.5 w-3.5" /> Geral
            </TabsTrigger>
            <TabsTrigger value="insumos" className="flex-1 flex items-center gap-1.5">
              <Boxes className="h-3.5 w-3.5" /> Insumos
              {insumos.length > 0 && (
                <Badge variant="secondary" className="ml-1 text-xs h-4 px-1">{insumos.length}</Badge>
              )}
            </TabsTrigger>
            <TabsTrigger value="preparos" className="flex-1 flex items-center gap-1.5">
              <FlaskConical className="h-3.5 w-3.5" /> Preparos
            </TabsTrigger>
          </TabsList>

          {/* ═══════════════ ABA GERAL ═══════════════ */}
          <TabsContent value="geral" className="space-y-4">
            {loadingEstab ? (
              <p className="text-muted-foreground text-sm">Carregando...</p>
            ) : (
              <Card>
                <CardContent className="py-4 px-4 space-y-4">
                  <div className="space-y-2">
                    <Label>Estilo de Comanda</Label>
                    <Select
                      value={estabelecimento?.estilo_comanda ?? "numero_sequencial"}
                      onValueChange={(v) => updateEstabMutation.mutate(v)}
                      disabled={updateEstabMutation.isPending}
                    >
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="numero_sequencial">Número Sequencial</SelectItem>
                        <SelectItem value="numero_mesa">Número da Mesa</SelectItem>
                        <SelectItem value="nome_cliente">Nome do Cliente</SelectItem>
                      </SelectContent>
                    </Select>
                    <p className="text-xs text-muted-foreground">
                      Define como novas comandas serão identificadas.
                    </p>
                  </div>
                </CardContent>
              </Card>
            )}
          </TabsContent>

          {/* ═══════════════ ABA INSUMOS ═══════════════ */}
          <TabsContent value="insumos" className="space-y-4">
            <div className="flex justify-between items-center">
              <p className="text-sm text-muted-foreground">Ingredientes e matérias-primas para cálculo de custo dinâmico</p>
              <Button size="sm" onClick={() => { resetInsumoForm(); setDialogOpen(true); }}>
                <Plus className="h-4 w-4 mr-1" /> Novo
              </Button>
            </div>

            {/* Stats */}
            {insumos.length > 0 && (
              <div className="grid grid-cols-3 gap-3">
                <div className="rounded-lg border p-3 text-center space-y-1">
                  <p className="text-xs text-muted-foreground">Normal</p>
                  <p className="text-lg font-bold text-[hsl(142,71%,35%)]">{stats.ok}</p>
                </div>
                <div className="rounded-lg border p-3 text-center space-y-1">
                  <p className="text-xs text-muted-foreground">Atenção</p>
                  <p className="text-lg font-bold text-[hsl(45,93%,30%)]">{stats.baixo}</p>
                </div>
                <div className="rounded-lg border p-3 text-center space-y-1">
                  <p className="text-xs text-muted-foreground">Crítico</p>
                  <p className="text-lg font-bold text-destructive">{stats.critico}</p>
                </div>
              </div>
            )}

            {/* Lista */}
            <Card>
              <CardContent className="py-4">
                {loadingInsumos ? (
                  <p className="text-sm text-muted-foreground text-center py-4">Carregando...</p>
                ) : insumos.length === 0 ? (
                  <div className="text-center py-8 space-y-2">
                    <Package className="h-10 w-10 text-muted-foreground mx-auto" />
                    <p className="text-sm text-muted-foreground">Nenhum insumo cadastrado ainda.</p>
                    <p className="text-xs text-muted-foreground">Clique em "Novo" para adicionar ingredientes.</p>
                  </div>
                ) : (
                  <div className="space-y-1">
                    {insumos.map((ins, i) => {
                      const status = getStatus(ins);
                      const cfg = statusConfig[status];
                      const { Icon } = cfg;
                      const deps = dependencias[ins.id] ?? [];
                      const expanded = expandedId === ins.id;
                      return (
                        <div key={ins.id}>
                          {i > 0 && <Separator className="my-1" />}
                          <div className="py-2 cursor-pointer" onClick={() => setExpandedId(expanded ? null : ins.id)}>
                            <div className="flex items-center gap-3">
                              <Icon className={`h-4 w-4 shrink-0 ${cfg.cls}`} />
                              <div className="flex-1 min-w-0">
                                <p className="text-sm font-medium text-foreground">{ins.nome}</p>
                                <p className="text-xs text-muted-foreground">
                                  R$ {ins.custo_unitario_atual.toFixed(4)}/{ins.unidade_medida}
                                  {ins.controla_estoque && ` · Estoque: ${ins.estoque_atual.toFixed(2)} ${ins.unidade_medida}`}
                                </p>
                              </div>
                              <div className="flex items-center gap-2 shrink-0">
                                <Badge variant="outline" className={`text-xs font-semibold ${cfg.badgeCls}`}>
                                  {cfg.label}
                                </Badge>
                                {expanded ? <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" /> : <ChevronRight className="h-3.5 w-3.5 text-muted-foreground" />}
                              </div>
                            </div>
                            {(status === "critico" || status === "baixo") && deps.length > 0 && (
                              <div className={`mt-1 ml-7 text-xs rounded px-2 py-1 ${status === "critico" ? "bg-destructive/10 text-destructive" : "bg-[hsl(45,93%,47%)]/10 text-[hsl(45,93%,30%)]"}`}>
                                Afeta {deps.length} produto{deps.length > 1 ? "s" : ""}: {deps.slice(0, 3).join(", ")}{deps.length > 3 ? "..." : ""}
                              </div>
                            )}
                          </div>
                          {expanded && (
                            <div className="ml-7 mb-2 space-y-2 pb-1">
                              <div className="grid grid-cols-2 gap-2 text-xs bg-muted rounded-md p-2">
                                <div><span className="text-muted-foreground">Unidade:</span> <span className="font-medium">{ins.unidade_medida}</span></div>
                                <div><span className="text-muted-foreground">Custo (méd. pond.):</span> <span className="font-medium">R$ {ins.custo_unitario_atual.toFixed(4)}</span></div>
                                {ins.controla_estoque && (
                                  <>
                                    <div><span className="text-muted-foreground">Estoque atual:</span> <span className="font-medium">{ins.estoque_atual.toFixed(2)} {ins.unidade_medida}</span></div>
                                    <div><span className="text-muted-foreground">Estoque mínimo:</span> <span className="font-medium">{ins.estoque_minimo} {ins.unidade_medida}</span></div>
                                  </>
                                )}
                                {deps.length > 0 && (
                                  <div className="col-span-2"><span className="text-muted-foreground">Usado em:</span> <span className="font-medium">{deps.join(", ")}</span></div>
                                )}
                              </div>
                              <div className="flex gap-2">
                                <Button size="sm" variant="outline" className="h-7 text-xs" onClick={(e) => { e.stopPropagation(); openEdit(ins); }}>
                                  <Pencil className="h-3 w-3 mr-1" /> Editar
                                </Button>
                                <Button size="sm" className="h-7 text-xs" onClick={(e) => { e.stopPropagation(); openReposicao(ins); }}>
                                  <ShoppingCart className="h-3 w-3 mr-1" /> Repor Estoque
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
          </TabsContent>

          {/* ═══════════════ ABA PREPAROS ═══════════════ */}
          <TabsContent value="preparos" className="space-y-4">
            <div className="rounded-lg border p-4 flex items-start gap-4">
              <div className="bg-primary/10 rounded-md p-2 shrink-0">
                <FlaskConical className="h-5 w-5 text-primary" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold text-foreground">Gerenciar Preparos</p>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Crie receitas baseadas em insumos para calcular custo de produção interna.
                  O custo unitário é atualizado automaticamente quando os insumos mudam.
                </p>
                {insumos.length === 0 ? (
                  <p className="text-xs text-destructive mt-2 font-medium">
                    ⚠ Cadastre insumos antes de criar preparos.
                  </p>
                ) : null}
              </div>
              <Link to="/preparos">
                <Button size="sm" variant="outline" disabled={insumos.length === 0}>
                  Abrir
                </Button>
              </Link>
            </div>
          </TabsContent>
        </Tabs>
      </div>

      {/* ══════════════════ Dialog: Cadastro / Edição ══════════════════ */}
      <Dialog open={dialogOpen} onOpenChange={(o) => { if (!o) resetInsumoForm(); }}>
        <DialogContent className="max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editId ? "Editar Insumo" : "Novo Insumo"}</DialogTitle>
          </DialogHeader>
          <form onSubmit={(e) => { e.preventDefault(); saveMutation.mutate(); }} className="space-y-4">
            <div className="space-y-2">
              <Label>Nome do insumo</Label>
              <Input value={nome} onChange={(e) => setNome(e.target.value)} required placeholder="Ex: Farinha de trigo" maxLength={100} />
            </div>
            <div className="space-y-2">
              <Label>Unidade de medida</Label>
              <Select value={unidade} onValueChange={setUnidade}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {UNIDADES.map(u => <SelectItem key={u} value={u}>{u}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>

            {!editId && (
              <>
                <Separator />
                <p className="text-sm font-medium text-foreground">Compra inicial</p>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-2">
                    <Label>Quantidade total ({unidade})</Label>
                    <Input type="number" step="0.001" min="0.001" value={novoQtdTotal} onChange={(e) => setNovoQtdTotal(e.target.value)} required placeholder="Ex: 10" />
                    <p className="text-xs text-muted-foreground">Total em {unidade} comprado</p>
                  </div>
                  <div className="space-y-2">
                    <Label>Valor total pago (R$)</Label>
                    <Input type="number" step="0.01" min="0.01" value={novoValorTotal} onChange={(e) => setNovoValorTotal(e.target.value)} required placeholder="Ex: 50.00" />
                  </div>
                </div>
                {novoCustoPreview !== null && (
                  <div className="bg-muted rounded-md p-3 text-sm space-y-1">
                    <div className="flex items-center gap-1.5">
                      <Scale className="h-3.5 w-3.5 text-primary" />
                      <span className="font-medium text-foreground">Custo unitário calculado</span>
                    </div>
                    <p className="text-lg font-bold text-foreground">
                      R$ {novoCustoPreview.toFixed(4)}<span className="text-sm font-normal text-muted-foreground">/{unidade}</span>
                    </p>
                  </div>
                )}
              </>
            )}

            <Separator />
            <div className="space-y-3">
              <div className="flex items-center justify-between rounded-md border p-3">
                <div>
                  <Label className="text-sm font-medium">Controlar estoque</Label>
                  <p className="text-xs text-muted-foreground">Débita ao fechar comanda</p>
                </div>
                <Switch checked={controlaEstoque} onCheckedChange={setControlaEstoque} />
              </div>
              {controlaEstoque && (
                <div className="space-y-2">
                  <Label>Estoque mínimo ({unidade})</Label>
                  <Input type="number" min="0" step="0.001" value={estoqueMinimo} onChange={(e) => setEstoqueMinimo(e.target.value)} placeholder="0" />
                  <p className="text-xs text-muted-foreground">Alerta quando estoque ≤ este valor</p>
                </div>
              )}
            </div>

            <Button type="submit" className="w-full" disabled={saveMutation.isPending}>
              {saveMutation.isPending ? "Salvando..." : "Salvar"}
            </Button>
          </form>
        </DialogContent>
      </Dialog>

      {/* ══════════════════ Dialog: Reposição ══════════════════ */}
      <Dialog open={reposicaoOpen} onOpenChange={(o) => { if (!o) setReposicaoOpen(false); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Scale className="h-4 w-4 text-primary" /> Repor Estoque
            </DialogTitle>
          </DialogHeader>
          {reposicaoInsumo && (
            <div className="space-y-4">
              <div className="rounded-lg bg-muted p-3 text-sm space-y-1">
                <p className="font-medium text-foreground">{reposicaoInsumo.nome}</p>
                <div className="grid grid-cols-2 gap-1 text-xs text-muted-foreground mt-1">
                  <span>Estoque: <strong className="text-foreground">{reposicaoInsumo.estoque_atual.toFixed(2)} {reposicaoInsumo.unidade_medida}</strong></span>
                  <span>Custo atual: <strong className="text-foreground">R$ {reposicaoInsumo.custo_unitario_atual.toFixed(4)}/{reposicaoInsumo.unidade_medida}</strong></span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-2">
                  <Label>Quantidade comprada ({reposicaoInsumo.unidade_medida})</Label>
                  <Input type="number" step="0.001" min="0.001" value={repQtdTotal} onChange={(e) => setRepQtdTotal(e.target.value)} placeholder="Ex: 10" />
                  <p className="text-xs text-muted-foreground">Total em {reposicaoInsumo.unidade_medida}</p>
                </div>
                <div className="space-y-2">
                  <Label>Valor total pago (R$)</Label>
                  <Input type="number" step="0.01" min="0.01" value={repValorTotal} onChange={(e) => setRepValorTotal(e.target.value)} placeholder="Ex: 55.00" />
                </div>
              </div>

              {repMediaPonderada !== null && (
                <div className="rounded-md border border-primary/20 bg-primary/5 p-3 space-y-2 text-sm">
                  <div className="flex items-center gap-1.5 text-primary font-medium">
                    <Scale className="h-3.5 w-3.5" /> Cálculo — Média Ponderada
                  </div>
                  <div className="text-xs text-muted-foreground font-mono bg-background rounded p-2">
                    ({reposicaoInsumo.estoque_atual.toFixed(2)} × R${reposicaoInsumo.custo_unitario_atual.toFixed(4)} + R${repValorNum.toFixed(2)})<br />
                    ÷ ({reposicaoInsumo.estoque_atual.toFixed(2)} + {repQtdNum.toFixed(2)})
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <div>
                      <p className="text-muted-foreground">Novo custo unitário</p>
                      <p className="font-bold text-foreground text-base">R$ {repMediaPonderada.toFixed(4)}<span className="text-xs font-normal text-muted-foreground">/{reposicaoInsumo.unidade_medida}</span></p>
                    </div>
                    <div>
                      <p className="text-muted-foreground">Estoque após reposição</p>
                      <p className="font-bold text-foreground text-base">{(reposicaoInsumo.estoque_atual + repQtdNum).toFixed(2)} <span className="text-xs font-normal text-muted-foreground">{reposicaoInsumo.unidade_medida}</span></p>
                    </div>
                  </div>
                  {Math.abs(repMediaPonderada - reposicaoInsumo.custo_unitario_atual) > 0.0001 && (
                    <p className="text-xs text-[hsl(45,93%,30%)] bg-[hsl(45,93%,97%)] dark:bg-[hsl(45,93%,10%)] rounded px-2 py-1">
                      ⚠️ Custo mudará de R$ {reposicaoInsumo.custo_unitario_atual.toFixed(4)} → R$ {repMediaPonderada.toFixed(4)}. Produtos vinculados recalculados automaticamente.
                    </p>
                  )}
                </div>
              )}

              <Button
                className="w-full"
                onClick={() => reposicaoMutation.mutate()}
                disabled={reposicaoMutation.isPending || !repQtdTotal || !repValorTotal}
              >
                {reposicaoMutation.isPending ? "Salvando..." : "Confirmar Reposição"}
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
