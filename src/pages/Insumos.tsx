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
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { toast } from "sonner";
import {
  ArrowLeft, Plus, Pencil, AlertTriangle, CheckCircle, XCircle,
  ShoppingCart, Package, ChevronDown, ChevronRight, Boxes,
} from "lucide-react";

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

export default function Insumos() {
  const { usuario, loading } = useAuth();
  const queryClient = useQueryClient();

  // --- State: Cadastro/Edição ---
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [nome, setNome] = useState("");
  const [unidade, setUnidade] = useState("unidade");
  const [qtdPorUnidadeCompra, setQtdPorUnidadeCompra] = useState("");
  const [valorPago, setValorPago] = useState("");
  const [qtdComprada, setQtdComprada] = useState("1");
  const [estoqueMinimo, setEstoqueMinimo] = useState("0");
  const [controlaEstoque, setControlaEstoque] = useState(true);

  // --- State: Reposição ---
  const [reposicaoOpen, setReposicaoOpen] = useState(false);
  const [reposicaoInsumo, setReposicaoInsumo] = useState<Insumo | null>(null);
  const [repQtdPorUnidade, setRepQtdPorUnidade] = useState("");
  const [repValorPago, setRepValorPago] = useState("");
  const [repQtdComprada, setRepQtdComprada] = useState("1");

  // --- State: Expand card ---
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const { data: insumos = [], isLoading } = useQuery({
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

  // Quais produtos dependem de cada insumo
  const { data: dependencias = {} } = useQuery({
    queryKey: ["insumo-dependencias", usuario?.estabelecimento_id],
    enabled: !!usuario,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("produto_insumos")
        .select("insumo_id, produtos(nome)")
        .in("produto_id", (await supabase.from("produtos")
          .select("id")
          .eq("estabelecimento_id", usuario!.estabelecimento_id)
          .eq("ativo", true)
          .then(r => r.data?.map(p => p.id) ?? [])));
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

  const calcCustoUnitario = (val: string, qtd: string) => {
    const v = parseFloat(val);
    const q = parseFloat(qtd);
    if (!v || !q || q === 0) return null;
    return v / q;
  };

  const saveMutation = useMutation({
    mutationFn: async () => {
      const custo = calcCustoUnitario(valorPago, qtdPorUnidadeCompra);
      if (!custo) throw new Error("Informe valor pago e quantidade válidos");
      const estoqueAdicionado = parseFloat(qtdPorUnidadeCompra) * parseFloat(qtdComprada || "1");

      if (editId) {
        const { error } = await supabase.from("insumos").update({
          nome,
          unidade_medida: unidade,
          custo_unitario_atual: custo,
          estoque_minimo: parseFloat(estoqueMinimo) || 0,
          controla_estoque: controlaEstoque,
        }).eq("id", editId);
        if (error) throw error;
      } else {
        // Criar insumo
        const { data: insumo, error: errInsumo } = await supabase.from("insumos").insert({
          estabelecimento_id: usuario!.estabelecimento_id,
          nome,
          unidade_medida: unidade,
          custo_unitario_atual: custo,
          estoque_atual: estoqueAdicionado,
          estoque_minimo: parseFloat(estoqueMinimo) || 0,
          controla_estoque: controlaEstoque,
        }).select().single();
        if (errInsumo) throw errInsumo;

        // Registrar compra inicial
        const { error: errCompra } = await supabase.from("compras_insumos").insert({
          insumo_id: insumo.id,
          estabelecimento_id: usuario!.estabelecimento_id,
          quantidade_por_unidade_compra: parseFloat(qtdPorUnidadeCompra),
          valor_pago_por_unidade_compra: parseFloat(valorPago),
          quantidade_comprada: parseFloat(qtdComprada || "1"),
          custo_unitario_calculado: custo,
          estoque_adicionado: estoqueAdicionado,
          usuario_id: usuario!.id,
        });
        if (errCompra) throw errCompra;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["insumos"] });
      toast.success(editId ? "Insumo atualizado" : "Insumo cadastrado");
      resetForm();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const reposicaoMutation = useMutation({
    mutationFn: async () => {
      if (!reposicaoInsumo) return;
      const custo = calcCustoUnitario(repValorPago, repQtdPorUnidade);
      if (!custo) throw new Error("Informe valor e quantidade válidos");
      const estAdicionado = parseFloat(repQtdPorUnidade) * parseFloat(repQtdComprada || "1");

      // Atualizar insumo
      const { error: errUpd } = await supabase.from("insumos").update({
        custo_unitario_atual: custo,
        estoque_atual: (reposicaoInsumo.estoque_atual ?? 0) + estAdicionado,
      }).eq("id", reposicaoInsumo.id);
      if (errUpd) throw errUpd;

      // Registrar compra
      const { error: errComp } = await supabase.from("compras_insumos").insert({
        insumo_id: reposicaoInsumo.id,
        estabelecimento_id: usuario!.estabelecimento_id,
        quantidade_por_unidade_compra: parseFloat(repQtdPorUnidade),
        valor_pago_por_unidade_compra: parseFloat(repValorPago),
        quantidade_comprada: parseFloat(repQtdComprada || "1"),
        custo_unitario_calculado: custo,
        estoque_adicionado: estAdicionado,
        usuario_id: usuario!.id,
      });
      if (errComp) throw errComp;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["insumos"] });
      toast.success("Estoque reposto com sucesso");
      setReposicaoOpen(false);
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const resetForm = () => {
    setDialogOpen(false);
    setEditId(null);
    setNome("");
    setUnidade("unidade");
    setQtdPorUnidadeCompra("");
    setValorPago("");
    setQtdComprada("1");
    setEstoqueMinimo("0");
    setControlaEstoque(true);
  };

  const openEdit = (ins: Insumo) => {
    setEditId(ins.id);
    setNome(ins.nome);
    setUnidade(ins.unidade_medida);
    setQtdPorUnidadeCompra("1");
    setValorPago(String(ins.custo_unitario_atual));
    setQtdComprada("1");
    setEstoqueMinimo(String(ins.estoque_minimo));
    setControlaEstoque(ins.controla_estoque);
    setDialogOpen(true);
  };

  const openReposicao = (ins: Insumo) => {
    setReposicaoInsumo(ins);
    setRepQtdPorUnidade("");
    setRepValorPago("");
    setRepQtdComprada("1");
    setReposicaoOpen(true);
  };

  if (loading) return <div className="min-h-screen flex items-center justify-center bg-background"><p className="text-muted-foreground">Carregando...</p></div>;
  if (!usuario) return <Navigate to="/login" replace />;
  if (usuario.tipo !== "admin") return <Navigate to="/" replace />;

  const getStatus = (ins: Insumo) => {
    if (!ins.controla_estoque) return "ok";
    const est = ins.estoque_atual;
    if (est <= 0) return "critico";
    if (est <= ins.estoque_minimo) return "baixo";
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

  const custoPreview = calcCustoUnitario(valorPago, qtdPorUnidadeCompra);
  const repCustoPreview = calcCustoUnitario(repValorPago, repQtdPorUnidade);

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b px-4 py-3 flex items-center gap-3">
        <Link to="/configuracoes">
          <Button variant="ghost" size="icon"><ArrowLeft className="h-4 w-4" /></Button>
        </Link>
        <h1 className="text-xl font-bold text-foreground flex-1">Insumos</h1>
        <Button size="sm" onClick={() => { resetForm(); setDialogOpen(true); }}>
          <Plus className="h-4 w-4 mr-1" /> Novo Insumo
        </Button>
      </header>

      <div className="max-w-2xl mx-auto p-4 space-y-5">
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
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <Boxes className="h-4 w-4 text-primary" />
              Insumos Cadastrados
            </CardTitle>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <p className="text-sm text-muted-foreground text-center py-4">Carregando...</p>
            ) : insumos.length === 0 ? (
              <div className="text-center py-8 space-y-2">
                <Package className="h-10 w-10 text-muted-foreground mx-auto" />
                <p className="text-sm text-muted-foreground">Nenhum insumo cadastrado ainda.</p>
                <p className="text-xs text-muted-foreground">Clique em "Novo Insumo" para começar.</p>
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
                      <div
                        className="py-2 cursor-pointer"
                        onClick={() => setExpandedId(expanded ? null : ins.id)}
                      >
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

                        {/* Critical alert with affected products */}
                        {(status === "critico" || status === "baixo") && deps.length > 0 && (
                          <div className={`mt-1 ml-7 text-xs rounded px-2 py-1 ${status === "critico" ? "bg-destructive/10 text-destructive" : "bg-[hsl(45,93%,47%)]/10 text-[hsl(45,93%,30%)]"}`}>
                            Afeta {deps.length} produto{deps.length > 1 ? "s" : ""}: {deps.slice(0, 3).join(", ")}{deps.length > 3 ? "..." : ""}
                          </div>
                        )}
                      </div>

                      {/* Expanded details */}
                      {expanded && (
                        <div className="ml-7 mb-2 space-y-2 pb-1">
                          <div className="grid grid-cols-2 gap-2 text-xs bg-muted rounded-md p-2">
                            <div><span className="text-muted-foreground">Unidade:</span> <span className="font-medium">{ins.unidade_medida}</span></div>
                            <div><span className="text-muted-foreground">Custo unitário:</span> <span className="font-medium">R$ {ins.custo_unitario_atual.toFixed(4)}</span></div>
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
      </div>

      {/* Dialog: Cadastro/Edição */}
      <Dialog open={dialogOpen} onOpenChange={(o) => { if (!o) resetForm(); }}>
        <DialogContent className="max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editId ? "Editar Insumo" : "Novo Insumo"}</DialogTitle>
          </DialogHeader>
          <form onSubmit={(e) => { e.preventDefault(); saveMutation.mutate(); }} className="space-y-4">
            <div className="space-y-2">
              <Label>Nome do insumo</Label>
              <Input value={nome} onChange={(e) => setNome(e.target.value)} required placeholder="Ex: Farinha de trigo" />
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
                    <Label>Qtd por unidade de compra ({unidade})</Label>
                    <Input type="number" step="0.001" min="0.001" value={qtdPorUnidadeCompra} onChange={(e) => setQtdPorUnidadeCompra(e.target.value)} required placeholder="Ex: 5" />
                    <p className="text-xs text-muted-foreground">Quantidade em {unidade} que vem em 1 embalagem/pacote</p>
                  </div>
                  <div className="space-y-2">
                    <Label>Valor pago por embalagem (R$)</Label>
                    <Input type="number" step="0.01" min="0.01" value={valorPago} onChange={(e) => setValorPago(e.target.value)} required placeholder="Ex: 25.00" />
                  </div>
                </div>
                <div className="space-y-2">
                  <Label>Quantidade de embalagens compradas</Label>
                  <Input type="number" step="1" min="1" value={qtdComprada} onChange={(e) => setQtdComprada(e.target.value)} placeholder="1" />
                </div>

                {custoPreview !== null && (
                  <div className="bg-muted rounded-md p-3 text-sm space-y-1">
                    <p><span className="text-muted-foreground">Custo unitário calculado:</span> <span className="font-semibold text-foreground">R$ {custoPreview.toFixed(4)}/{unidade}</span></p>
                    <p><span className="text-muted-foreground">Estoque adicionado:</span> <span className="font-semibold text-foreground">{(parseFloat(qtdPorUnidadeCompra || "0") * parseFloat(qtdComprada || "1")).toFixed(2)} {unidade}</span></p>
                  </div>
                )}
              </>
            )}

            {editId && (
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-2">
                  <Label>Qtd por unidade de compra ({unidade})</Label>
                  <Input type="number" step="0.001" min="0.001" value={qtdPorUnidadeCompra} onChange={(e) => setQtdPorUnidadeCompra(e.target.value)} required placeholder="Ex: 1" />
                </div>
                <div className="space-y-2">
                  <Label>Valor pago por embalagem (R$)</Label>
                  <Input type="number" step="0.01" min="0" value={valorPago} onChange={(e) => setValorPago(e.target.value)} required />
                </div>
              </div>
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
                  <p className="text-xs text-muted-foreground">Alerta visual quando estoque ≤ este valor</p>
                </div>
              )}
            </div>

            <Button type="submit" className="w-full" disabled={saveMutation.isPending}>
              {saveMutation.isPending ? "Salvando..." : "Salvar"}
            </Button>
          </form>
        </DialogContent>
      </Dialog>

      {/* Dialog: Reposição de Estoque */}
      <Dialog open={reposicaoOpen} onOpenChange={(o) => { if (!o) setReposicaoOpen(false); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Repor Estoque</DialogTitle>
          </DialogHeader>
          {reposicaoInsumo && (
            <div className="space-y-4">
              <div className="rounded-lg bg-muted p-3 text-sm">
                <p className="font-medium text-foreground">{reposicaoInsumo.nome}</p>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Estoque atual: <strong>{reposicaoInsumo.estoque_atual.toFixed(2)} {reposicaoInsumo.unidade_medida}</strong>
                  {" · "}Custo atual: <strong>R$ {reposicaoInsumo.custo_unitario_atual.toFixed(4)}/{reposicaoInsumo.unidade_medida}</strong>
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-2">
                  <Label>Qtd por embalagem ({reposicaoInsumo.unidade_medida})</Label>
                  <Input type="number" step="0.001" min="0.001" value={repQtdPorUnidade} onChange={(e) => setRepQtdPorUnidade(e.target.value)} placeholder="Ex: 5" />
                </div>
                <div className="space-y-2">
                  <Label>Valor pago por embalagem (R$)</Label>
                  <Input type="number" step="0.01" min="0.01" value={repValorPago} onChange={(e) => setRepValorPago(e.target.value)} placeholder="Ex: 27.50" />
                </div>
              </div>

              <div className="space-y-2">
                <Label>Qtd de embalagens compradas</Label>
                <Input type="number" step="1" min="1" value={repQtdComprada} onChange={(e) => setRepQtdComprada(e.target.value)} placeholder="1" />
              </div>

              {repCustoPreview !== null && (
                <div className="bg-muted rounded-md p-3 text-sm space-y-1">
                  <p><span className="text-muted-foreground">Novo custo unitário:</span> <span className="font-semibold text-foreground">R$ {repCustoPreview.toFixed(4)}/{reposicaoInsumo.unidade_medida}</span></p>
                  <p>
                    <span className="text-muted-foreground">Estoque após reposição:</span>{" "}
                    <span className="font-semibold text-foreground">
                      {(reposicaoInsumo.estoque_atual + parseFloat(repQtdPorUnidade || "0") * parseFloat(repQtdComprada || "1")).toFixed(2)} {reposicaoInsumo.unidade_medida}
                    </span>
                  </p>
                  {repCustoPreview !== reposicaoInsumo.custo_unitario_atual && (
                    <p className="text-xs text-amber-600">⚠️ O custo mudou. Produtos vinculados serão recalculados automaticamente.</p>
                  )}
                </div>
              )}

              <Button className="w-full" onClick={() => reposicaoMutation.mutate()} disabled={reposicaoMutation.isPending || !repQtdPorUnidade || !repValorPago}>
                {reposicaoMutation.isPending ? "Salvando..." : "Confirmar Reposição"}
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
