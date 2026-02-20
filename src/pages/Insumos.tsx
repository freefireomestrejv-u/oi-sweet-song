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
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { toast } from "sonner";
import {
  ArrowLeft, Plus, Pencil, AlertTriangle, CheckCircle, XCircle,
  ShoppingCart, Package, ChevronDown, ChevronRight, Boxes, Scale, Trash2,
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

// ─── Unidades de compra permitidas ────────────────────────────────────────────
const UNIDADES_COMPRA = ["g", "kg", "ml", "l", "unidade"];

/**
 * Converte a quantidade digitada para a unidade BASE (g, ml, unidade).
 * kg → g (×1000), l/litro → ml (×1000), demais sem conversão.
 */
function toBase(qtd: number, unidadeCompra: string): number {
  if (unidadeCompra === "kg") return qtd * 1000;
  if (unidadeCompra === "l" || unidadeCompra === "litro") return qtd * 1000;
  return qtd;
}

/**
 * Retorna a unidade BASE que deve ser salva no banco dado a unidade de compra.
 * kg → g, l/litro → ml, demais igual.
 */
function unidadeBase(unidadeCompra: string): string {
  if (unidadeCompra === "kg") return "g";
  if (unidadeCompra === "l" || unidadeCompra === "litro") return "ml";
  return unidadeCompra;
}

/** Exibição inteligente: ≥1000g → kg, ≥1000ml → L */
function formatQtd(qtd: number, unidade: string): string {
  if (unidade === "g" && qtd >= 1000) {
    const kg = (qtd / 1000);
    return `${kg % 1 === 0 ? kg.toFixed(0) : kg.toFixed(3).replace(/\.?0+$/, "")} kg`;
  }
  if (unidade === "ml" && qtd >= 1000) {
    const l = (qtd / 1000);
    return `${l % 1 === 0 ? l.toFixed(0) : l.toFixed(3).replace(/\.?0+$/, "")} L`;
  }
  return `${qtd % 1 === 0 ? qtd.toFixed(0) : qtd.toFixed(3).replace(/\.?0+$/, "")} ${unidade}`;
}

/**
 * Normaliza custo para exibição: g → por kg (×1000), ml → por L (×1000)
 */
function normalizarCusto(custoBase: number, unidade: string): { valor: number; unidade: string } {
  if (unidade === "g")  return { valor: custoBase * 1000, unidade: "kg" };
  if (unidade === "ml") return { valor: custoBase * 1000, unidade: "L" };
  return { valor: custoBase, unidade };
}

/** Média ponderada do custo unitário */
function calcMediaPonderada(estoqueAtual: number, custoAtual: number, qtdComprada: number, valorTotal: number): number {
  const totalQtd = estoqueAtual + qtdComprada;
  if (totalQtd <= 0) return 0;
  if (estoqueAtual <= 0) return valorTotal / qtdComprada;
  return (estoqueAtual * custoAtual + valorTotal) / totalQtd;
}

/** Label amigável para a unidade de compra */
function labelUnidadeCompra(u: string): string {
  const map: Record<string, string> = { g: "Gramas (g)", kg: "Quilogramas (kg)", ml: "Mililitros (ml)", l: "Litros (L)", unidade: "Unidade" };
  return map[u] ?? u;
}

export default function Insumos() {
  const { usuario, loading } = useAuth();
  const queryClient = useQueryClient();

  // --- State: Cadastro/Edição ---
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [nome, setNome] = useState("");
  const [unidadeCompra, setUnidadeCompra] = useState("unidade"); // unidade de compra (pode ser kg, l, etc.)
  const [novoQtdPorEmb, setNovoQtdPorEmb] = useState("");
  const [novoNumEmb, setNovoNumEmb] = useState("");
  const [novoValorTotal, setNovoValorTotal] = useState("");
  const [estoqueMinimo, setEstoqueMinimo] = useState("0");
  const [controlaEstoque, setControlaEstoque] = useState(true);

  // --- State: Reposição ---
  const [reposicaoOpen, setReposicaoOpen] = useState(false);
  const [reposicaoInsumo, setReposicaoInsumo] = useState<Insumo | null>(null);
  const [repUnidadeCompra, setRepUnidadeCompra] = useState("g");
  const [repQtdPorEmb, setRepQtdPorEmb] = useState("");
  const [repNumEmb, setRepNumEmb] = useState("");
  const [repValorTotal, setRepValorTotal] = useState("");
  const [repValidade, setRepValidade] = useState("");
  const [repLote, setRepLote] = useState("");

  // --- State: Expand / Delete ---
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [excluirInsumo, setExcluirInsumo] = useState<Insumo | null>(null);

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

  const { data: dependencias = {} } = useQuery({
    queryKey: ["insumo-dependencias", usuario?.estabelecimento_id],
    enabled: !!usuario,
    queryFn: async () => {
      const prodIds = await supabase
        .from("produtos").select("id")
        .eq("estabelecimento_id", usuario!.estabelecimento_id).eq("ativo", true)
        .then(r => r.data?.map(p => p.id) ?? []);
      if (prodIds.length === 0) return {};
      const { data, error } = await supabase
        .from("produto_insumos").select("insumo_id, produtos(nome)").in("produto_id", prodIds);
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

  // --- Novo insumo ---
  const saveMutation = useMutation({
    mutationFn: async () => {
      const qtdPorEmbRaw = parseFloat(novoQtdPorEmb);
      const numEmb = parseFloat(novoNumEmb) || 1;
      const valor = parseFloat(novoValorTotal);
      if (!qtdPorEmbRaw || qtdPorEmbRaw <= 0) throw new Error("Informe a quantidade por embalagem");
      if (!valor || valor <= 0) throw new Error("Informe um valor pago válido");

      if (editId) {
        const { error } = await supabase.from("insumos").update({
          nome,
          estoque_minimo: toBase(parseFloat(estoqueMinimo) || 0, unidadeCompra),
          controla_estoque: controlaEstoque,
          // unidade_medida NÃO muda ao editar (mantém a base já cadastrada)
        }).eq("id", editId);
        if (error) throw error;
      } else {
        // Converter para unidade base antes de salvar
        const qtdPorEmbBase = toBase(qtdPorEmbRaw, unidadeCompra);
        const qtdTotalBase = qtdPorEmbBase * numEmb;
        const custoUnitario = valor / qtdTotalBase; // custo por unidade BASE
        const unidadeSalvar = unidadeBase(unidadeCompra);

        const { data: insumo, error: errInsumo } = await supabase.from("insumos").insert({
          estabelecimento_id: usuario!.estabelecimento_id,
          nome,
          unidade_medida: unidadeSalvar,       // sempre base (g, ml, unidade)
          custo_unitario_atual: custoUnitario,
          estoque_atual: qtdTotalBase,
          estoque_minimo: toBase(parseFloat(estoqueMinimo) || 0, unidadeCompra),
          controla_estoque: controlaEstoque,
        }).select().single();
        if (errInsumo) throw errInsumo;

        // Registrar compra inicial (valores também em unidade base)
        const { error: errCompra } = await supabase.from("compras_insumos").insert({
          insumo_id: insumo.id,
          estabelecimento_id: usuario!.estabelecimento_id,
          quantidade_por_unidade_compra: qtdPorEmbBase,
          valor_pago_por_unidade_compra: valor / numEmb,
          quantidade_comprada: numEmb,
          custo_unitario_calculado: custoUnitario,
          estoque_adicionado: qtdTotalBase,
          usuario_id: usuario!.id,
        });
        if (errCompra) throw errCompra;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["insumos"] });
      queryClient.invalidateQueries({ queryKey: ["produtos"] });
      toast.success(editId ? "Insumo atualizado" : "Insumo cadastrado");
      resetForm();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  // --- Reposição ---
  const reposicaoMutation = useMutation({
    mutationFn: async () => {
      if (!reposicaoInsumo) return;
      const qtdPorEmbRaw = parseFloat(repQtdPorEmb);
      const numEmb = parseFloat(repNumEmb) || 1;
      const valor = parseFloat(repValorTotal);
      if (!qtdPorEmbRaw || qtdPorEmbRaw <= 0) throw new Error("Informe a quantidade por embalagem");
      if (!valor || valor <= 0) throw new Error("Informe um valor total válido");

      // Converter para unidade base do insumo
      const qtdPorEmbBase = toBase(qtdPorEmbRaw, repUnidadeCompra);
      const qtdTotalBase = qtdPorEmbBase * numEmb;

      const novoCusto = calcMediaPonderada(
        reposicaoInsumo.estoque_atual,
        reposicaoInsumo.custo_unitario_atual,
        qtdTotalBase,
        valor,
      );
      const novoEstoque = reposicaoInsumo.estoque_atual + qtdTotalBase;

      const { error: errUpd } = await supabase.from("insumos").update({
        custo_unitario_atual: novoCusto,
        estoque_atual: novoEstoque,
      }).eq("id", reposicaoInsumo.id);
      if (errUpd) throw errUpd;

      const { error: errComp } = await supabase.from("compras_insumos").insert({
        insumo_id: reposicaoInsumo.id,
        estabelecimento_id: usuario!.estabelecimento_id,
        quantidade_por_unidade_compra: qtdPorEmbBase,
        valor_pago_por_unidade_compra: valor / numEmb,
        quantidade_comprada: numEmb,
        custo_unitario_calculado: novoCusto,
        estoque_adicionado: qtdTotalBase,
        usuario_id: usuario!.id,
      });
      if (errComp) throw errComp;

      // Registrar lote com validade (se informado)
      if (repValidade) {
        const custoUnitLote = qtdTotalBase > 0 ? valor / qtdTotalBase : novoCusto;
        const { error: errLote } = await supabase.from("lotes_insumos").insert({
          insumo_id: reposicaoInsumo.id,
          estabelecimento_id: usuario!.estabelecimento_id,
          quantidade: qtdTotalBase,
          custo_unitario: custoUnitLote,
          data_validade: repValidade,
          lote: repLote || null,
          usuario_id: usuario!.id,
        });
        if (errLote) throw errLote;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["insumos"] });
      queryClient.invalidateQueries({ queryKey: ["produtos"] });
      queryClient.invalidateQueries({ queryKey: ["custos-insumos-produtos"] });
      queryClient.invalidateQueries({ queryKey: ["alertas-validade"] });
      toast.success("Estoque reposto · Custo dos produtos recalculado");
      setReposicaoOpen(false);
      setRepValidade("");
      setRepLote("");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  // --- Excluir ---
  const excluirMutation = useMutation({
    mutationFn: async (id: string) => {
      const [{ count: countProd }, { count: countPrep }] = await Promise.all([
        supabase.from("produto_insumos").select("id", { count: "exact", head: true }).eq("insumo_id", id),
        supabase.from("preparo_itens").select("id", { count: "exact", head: true }).eq("insumo_id", id),
      ]);
      if ((countProd ?? 0) > 0) throw new Error("Insumo está vinculado a produtos — remova os vínculos antes de excluir.");
      if ((countPrep ?? 0) > 0) throw new Error("Insumo está vinculado a preparos — remova os vínculos antes de excluir.");
      const { error } = await supabase.from("insumos").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["insumos"] });
      toast.success("Insumo excluído");
      setExcluirInsumo(null);
      setExpandedId(null);
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const resetForm = () => {
    setDialogOpen(false);
    setEditId(null);
    setNome("");
    setUnidadeCompra("unidade");
    setNovoQtdPorEmb("");
    setNovoNumEmb("");
    setNovoValorTotal("");
    setEstoqueMinimo("0");
    setControlaEstoque(true);
  };

  const openEdit = (ins: Insumo) => {
    setEditId(ins.id);
    setNome(ins.nome);
    // Ao editar, mostramos a unidade base já salva
    setUnidadeCompra(ins.unidade_medida);
    setEstoqueMinimo(String(ins.estoque_minimo));
    setControlaEstoque(ins.controla_estoque);
    setNovoQtdPorEmb("");
    setNovoNumEmb("");
    setNovoValorTotal("");
    setDialogOpen(true);
  };

  const openReposicao = (ins: Insumo) => {
    setReposicaoInsumo(ins);
    // Sugestão de unidade de compra compatível com a base do insumo
    setRepUnidadeCompra(ins.unidade_medida === "g" ? "kg" : ins.unidade_medida === "ml" ? "l" : ins.unidade_medida);
    setRepQtdPorEmb("");
    setRepNumEmb("");
    setRepValorTotal("");
    setRepValidade("");
    setRepLote("");
    setReposicaoOpen(true);
  };

  if (loading) return <div className="min-h-screen flex items-center justify-center bg-background"><p className="text-muted-foreground">Carregando...</p></div>;
  if (!usuario) return <Navigate to="/login" replace />;
  if (usuario.tipo !== "admin") return <Navigate to="/" replace />;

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

  // Previews — novo insumo (calcular em unidade base)
  const novoQtdPorEmbNum = parseFloat(novoQtdPorEmb) || 0;
  const novoNumEmbNum = parseFloat(novoNumEmb) || 1;
  const novoQtdPorEmbBase = toBase(novoQtdPorEmbNum, unidadeCompra);
  const novoQtdTotalBase = novoQtdPorEmbBase * novoNumEmbNum;
  const novoValorNum = parseFloat(novoValorTotal) || 0;
  const novoCustoPreview = novoQtdTotalBase > 0 && novoValorNum > 0 ? novoValorNum / novoQtdTotalBase : null;
  const unidadeBaseCadastro = unidadeBase(unidadeCompra);

  // Previews — reposição
  const repQtdPorEmbNum = parseFloat(repQtdPorEmb) || 0;
  const repNumEmbNum = parseFloat(repNumEmb) || 1;
  const repQtdPorEmbBase = toBase(repQtdPorEmbNum, repUnidadeCompra);
  const repQtdTotalBase = repQtdPorEmbBase * repNumEmbNum;
  const repValorNum = parseFloat(repValorTotal) || 0;
  const repMediaPonderada = repQtdTotalBase > 0 && repValorNum > 0 && reposicaoInsumo
    ? calcMediaPonderada(reposicaoInsumo.estoque_atual, reposicaoInsumo.custo_unitario_atual, repQtdTotalBase, repValorNum)
    : null;

  // Opções de unidade de compra compatíveis com o insumo sendo reposto
  const repOpcoesUnidade = reposicaoInsumo
    ? (reposicaoInsumo.unidade_medida === "g" ? ["g", "kg"] : reposicaoInsumo.unidade_medida === "ml" ? ["ml", "l"] : [reposicaoInsumo.unidade_medida])
    : ["unidade"];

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
                      <div className="py-2">
                        <div className="flex items-center gap-3 cursor-pointer" onClick={() => setExpandedId(expanded ? null : ins.id)}>
                          <Icon className={`h-4 w-4 shrink-0 ${cfg.cls}`} />
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-medium text-foreground">{ins.nome}</p>
                            <p className="text-xs text-muted-foreground">
                              {(() => { const cn = normalizarCusto(ins.custo_unitario_atual, ins.unidade_medida); return `R$ ${cn.valor.toFixed(2)}/${cn.unidade}`; })()}
                              {ins.controla_estoque && ` · Estoque: ${formatQtd(ins.estoque_atual, ins.unidade_medida)}`}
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
                            <div><span className="text-muted-foreground">Unidade base:</span> <span className="font-medium">{ins.unidade_medida}</span></div>
                            <div><span className="text-muted-foreground">Custo (méd. pond.):</span> <span className="font-medium">{(() => { const cn = normalizarCusto(ins.custo_unitario_atual, ins.unidade_medida); return `R$ ${cn.valor.toFixed(2)}/${cn.unidade}`; })()}</span></div>
                            {ins.controla_estoque && (
                              <>
                                <div><span className="text-muted-foreground">Estoque atual:</span> <span className="font-medium">{formatQtd(ins.estoque_atual, ins.unidade_medida)}</span></div>
                                <div><span className="text-muted-foreground">Estoque mínimo:</span> <span className="font-medium">{formatQtd(ins.estoque_minimo, ins.unidade_medida)}</span></div>
                              </>
                            )}
                            {deps.length > 0 && (
                              <div className="col-span-2"><span className="text-muted-foreground">Usado em:</span> <span className="font-medium">{deps.join(", ")}</span></div>
                            )}
                          </div>
                          <div className="flex flex-wrap gap-2">
                            <Button size="sm" variant="outline" className="gap-1 whitespace-nowrap" onClick={() => openEdit(ins)}>
                              <Pencil className="h-3.5 w-3.5 shrink-0" /> Editar
                            </Button>
                            <Button size="sm" className="gap-1 whitespace-nowrap" onClick={() => openReposicao(ins)}>
                              <ShoppingCart className="h-3.5 w-3.5 shrink-0" /> Repor Estoque
                            </Button>
                            <Button
                              size="sm" variant="destructive" className="gap-1 whitespace-nowrap ml-auto"
                              onClick={() => setExcluirInsumo(ins)}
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
      </div>

      {/* ===================== Dialog: Cadastro/Edição ===================== */}
      <Dialog open={dialogOpen} onOpenChange={(o) => { if (!o) resetForm(); }}>
        <DialogContent className="max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editId ? "Editar Insumo" : "Novo Insumo"}</DialogTitle>
          </DialogHeader>
          <form onSubmit={(e) => { e.preventDefault(); saveMutation.mutate(); }} className="space-y-4">
            <div className="space-y-2">
              <Label>Nome do insumo</Label>
              <Input value={nome} onChange={(e) => setNome(e.target.value)} required placeholder="Ex: Farinha de trigo" maxLength={100} />
            </div>

            {!editId && (
              <div className="space-y-2">
                <Label>Unidade de compra</Label>
                <Select value={unidadeCompra} onValueChange={setUnidadeCompra}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {UNIDADES_COMPRA.map(u => (
                      <SelectItem key={u} value={u}>{labelUnidadeCompra(u)}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {(unidadeCompra === "kg" || unidadeCompra === "l") && (
                  <p className="text-xs text-primary font-medium">
                    ✓ O banco armazenará em <strong>{unidadeBase(unidadeCompra)}</strong> (conversão automática)
                  </p>
                )}
              </div>
            )}

            {!editId && (
              <>
                <Separator />
                <p className="text-sm font-medium text-foreground">Compra inicial</p>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-2">
                    <Label>Quantidade por embalagem ({unidadeCompra})</Label>
                    <Input
                      type="number" step="0.001" min="0.001"
                      value={novoQtdPorEmb}
                      onChange={(e) => setNovoQtdPorEmb(e.target.value)}
                      required
                      placeholder={unidadeCompra === "kg" ? "Ex: 5" : unidadeCompra === "l" ? "Ex: 1" : unidadeCompra === "g" ? "Ex: 5000" : "Ex: 1"}
                    />
                    <p className="text-xs text-muted-foreground">
                      {unidadeCompra === "kg" ? "Ex: pacote de 5 kg" : unidadeCompra === "l" ? "Ex: garrafa de 1 L" : "Quanto tem em cada embalagem"}
                    </p>
                  </div>
                  <div className="space-y-2">
                    <Label>Nº de embalagens compradas</Label>
                    <Input
                      type="number" step="1" min="1"
                      value={novoNumEmb}
                      onChange={(e) => setNovoNumEmb(e.target.value)}
                      placeholder="Ex: 2"
                    />
                    <p className="text-xs text-muted-foreground">Quantas unidades comprou</p>
                  </div>
                </div>
                <div className="space-y-2">
                  <Label>Valor total pago (R$)</Label>
                  <Input
                    type="number" step="0.01" min="0.01"
                    value={novoValorTotal}
                    onChange={(e) => setNovoValorTotal(e.target.value)}
                    required placeholder="Ex: 50.00"
                  />
                </div>

                {novoCustoPreview !== null && (() => {
                  const custoNorm = normalizarCusto(novoCustoPreview, unidadeBaseCadastro);
                  return (
                    <div className="bg-muted rounded-md p-3 text-sm space-y-1">
                      <div className="flex items-center gap-1.5">
                        <Scale className="h-3.5 w-3.5 text-primary" />
                        <span className="font-medium text-foreground">Resumo da compra</span>
                      </div>
                      <p className="text-xs text-muted-foreground">
                        Total em estoque: <strong className="text-foreground">{formatQtd(novoQtdTotalBase, unidadeBaseCadastro)}</strong>
                        {(unidadeCompra === "kg" || unidadeCompra === "l") && (
                          <span className="ml-1 text-primary">
                            ({novoQtdPorEmbNum} {unidadeCompra} × {novoNumEmbNum} emb. → {unidadeBaseCadastro === "g" ? `${novoQtdTotalBase}g` : `${novoQtdTotalBase}ml`})
                          </span>
                        )}
                      </p>
                      <p className="text-lg font-bold text-foreground">
                        R$ {custoNorm.valor.toFixed(2)}<span className="text-sm font-normal text-muted-foreground">/{custoNorm.unidade}</span>
                      </p>
                    </div>
                  );
                })()}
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
                  <Label>Estoque mínimo ({editId ? "na unidade base do insumo" : unidadeCompra})</Label>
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

      {/* ===================== Dialog: Reposição ===================== */}
      <Dialog open={reposicaoOpen} onOpenChange={(o) => { if (!o) setReposicaoOpen(false); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Scale className="h-4 w-4 text-primary" />
              Repor Estoque
            </DialogTitle>
          </DialogHeader>
          {reposicaoInsumo && (
            <div className="space-y-4">
              <div className="rounded-lg bg-muted p-3 text-sm space-y-1">
                <p className="font-medium text-foreground">{reposicaoInsumo.nome}</p>
                <div className="grid grid-cols-2 gap-1 text-xs text-muted-foreground mt-1">
                  <span>Estoque atual: <strong className="text-foreground">{formatQtd(reposicaoInsumo.estoque_atual, reposicaoInsumo.unidade_medida)}</strong></span>
                  <span>Custo atual: <strong className="text-foreground">{(() => { const cn = normalizarCusto(reposicaoInsumo.custo_unitario_atual, reposicaoInsumo.unidade_medida); return `R$ ${cn.valor.toFixed(2)}/${cn.unidade}`; })()}</strong></span>
                </div>
              </div>

              <div className="space-y-2">
                <Label>Unidade de compra</Label>
                <Select value={repUnidadeCompra} onValueChange={setRepUnidadeCompra}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {repOpcoesUnidade.map(u => (
                      <SelectItem key={u} value={u}>{labelUnidadeCompra(u)}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-2">
                  <Label>Qtd por embalagem ({repUnidadeCompra})</Label>
                  <Input
                    type="number" step="0.001" min="0.001"
                    value={repQtdPorEmb}
                    onChange={(e) => setRepQtdPorEmb(e.target.value)}
                    placeholder={repUnidadeCompra === "kg" ? "Ex: 5" : repUnidadeCompra === "l" ? "Ex: 1" : "Ex: 1000"}
                  />
                </div>
                <div className="space-y-2">
                  <Label>Nº de embalagens</Label>
                  <Input
                    type="number" step="1" min="1"
                    value={repNumEmb}
                    onChange={(e) => setRepNumEmb(e.target.value)}
                    placeholder="Ex: 2"
                  />
                </div>
              </div>
              <div className="space-y-2">
                <Label>Valor total pago (R$)</Label>
                <Input
                  type="number" step="0.01" min="0.01"
                  value={repValorTotal}
                  onChange={(e) => setRepValorTotal(e.target.value)}
                  placeholder="Ex: 55.00"
                />
              </div>

              <Separator />
              <p className="text-xs font-medium text-foreground">Controle de validade <span className="font-normal text-muted-foreground">(opcional)</span></p>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-2">
                  <Label>Data de validade</Label>
                  <input
                    type="date"
                    value={repValidade}
                    onChange={(e) => setRepValidade(e.target.value)}
                    className="w-full h-9 rounded-md border border-input bg-background px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                  />
                </div>
                <div className="space-y-2">
                  <Label>Nº do lote</Label>
                  <Input
                    value={repLote}
                    onChange={(e) => setRepLote(e.target.value)}
                    placeholder="Ex: L2025-01"
                  />
                </div>
              </div>
              {repValidade && (
                <p className="text-xs text-primary">
                  ✓ Alerta de validade será criado para este lote no dashboard.
                </p>
              )}

              {repMediaPonderada !== null && (() => {
                const custoNorm = normalizarCusto(repMediaPonderada, reposicaoInsumo.unidade_medida);
                const custoAtualNorm = normalizarCusto(reposicaoInsumo.custo_unitario_atual, reposicaoInsumo.unidade_medida);
                return (
                  <div className="rounded-md border border-primary/20 bg-primary/5 p-3 space-y-2 text-sm">
                    <div className="flex items-center gap-1.5 text-primary font-medium">
                      <Scale className="h-3.5 w-3.5" />
                      Cálculo — Média Ponderada
                    </div>
                    <p className="text-xs text-muted-foreground">
                      Total a adicionar: <strong className="text-foreground">{formatQtd(repQtdTotalBase, reposicaoInsumo.unidade_medida)}</strong>
                      {(repUnidadeCompra === "kg" || repUnidadeCompra === "l") && (
                        <span className="ml-1 text-primary">({repQtdPorEmbNum} {repUnidadeCompra} × {repNumEmbNum} emb.)</span>
                      )}
                    </p>
                    <div className="grid grid-cols-2 gap-2 text-xs">
                      <div>
                        <p className="text-muted-foreground">Novo custo unitário</p>
                        <p className="font-bold text-foreground text-base">R$ {custoNorm.valor.toFixed(2)}<span className="text-xs font-normal text-muted-foreground">/{custoNorm.unidade}</span></p>
                      </div>
                      <div>
                        <p className="text-muted-foreground">Estoque após reposição</p>
                        <p className="font-bold text-foreground text-base">{formatQtd(reposicaoInsumo.estoque_atual + repQtdTotalBase, reposicaoInsumo.unidade_medida)}</p>
                      </div>
                    </div>
                    {Math.abs(repMediaPonderada - reposicaoInsumo.custo_unitario_atual) > 0.0001 && (
                      <p className="text-xs text-[hsl(45,93%,30%)] bg-[hsl(45,93%,97%)] dark:bg-[hsl(45,93%,10%)] rounded px-2 py-1">
                        ⚠️ Custo mudará de R$ {custoAtualNorm.valor.toFixed(2)}/{custoAtualNorm.unidade} → R$ {custoNorm.valor.toFixed(2)}/{custoNorm.unidade}. Produtos vinculados serão recalculados automaticamente.
                      </p>
                    )}
                  </div>
                );
              })()}

              <Button
                className="w-full"
                onClick={() => reposicaoMutation.mutate()}
                disabled={reposicaoMutation.isPending || !repQtdPorEmb || !repValorTotal}
              >
                {reposicaoMutation.isPending ? "Salvando..." : "Confirmar Reposição"}
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* ===================== AlertDialog: Confirmar Exclusão ===================== */}
      <AlertDialog open={!!excluirInsumo} onOpenChange={(o) => { if (!o) setExcluirInsumo(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2">
              <Trash2 className="h-4 w-4 text-destructive" />
              Excluir insumo
            </AlertDialogTitle>
            <AlertDialogDescription>
              Tem certeza que deseja excluir <strong>{excluirInsumo?.nome}</strong>?
              {excluirInsumo && (dependencias[excluirInsumo.id]?.length ?? 0) > 0 && (
                <span className="block mt-2 text-destructive font-medium">
                  ⚠️ Este insumo está vinculado a produtos — remova os vínculos antes de excluir.
                </span>
              )}
              {!(excluirInsumo && (dependencias[excluirInsumo.id]?.length ?? 0) > 0) && (
                <span className="block mt-1">Esta ação não pode ser desfeita.</span>
              )}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={() => excluirInsumo && excluirMutation.mutate(excluirInsumo.id)}
              disabled={excluirMutation.isPending}
            >
              {excluirMutation.isPending ? "Excluindo..." : "Excluir"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
