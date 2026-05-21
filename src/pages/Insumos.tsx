import { useState } from "react";
import { getDataBrasilia } from "@/utils/dataBrasilia";
import { useAuth } from "@/hooks/useAuth";
import { Navigate, Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useUnidades } from "@/hooks/useUnidades";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { useLimitePlano } from "@/hooks/useLimitePlano";
import {
  ArrowLeft, Plus, Pencil, Trash2, ChevronDown, ChevronRight, Boxes,
  Package, Scale, AlertTriangle, CheckCircle, XCircle, ShoppingCart, X,
  Clock
} from "lucide-react";
import { formatBRL } from "@/utils/format";
import { UsageBadge } from "@/components/UsageBadge";
import { CurrencyInput } from "@/components/ui/currency-input";
import { format } from "date-fns";

// ─── Types ────────────────────────────────────────────────────────────────────

type Insumo = {
  id: string;
  nome: string;
  unidade_medida: string;
  custo_unitario_atual: number;
  estoque_atual: number;
  estoque_minimo: number;
  controla_estoque: boolean;
};

// ─── Helpers ──────────────────────────────────────────────────────────────────

const UNIDADES_COMPRA = ["g", "kg", "ml", "l", "unidade"];

function toBase(qtd: number, unidadeCompra: string): number {
  if (unidadeCompra === "kg") return qtd * 1000;
  if (unidadeCompra === "l" || unidadeCompra === "litro") return qtd * 1000;
  return qtd;
}

function unidadeBase(unidadeCompra: string): string {
  if (unidadeCompra === "kg") return "g";
  if (unidadeCompra === "l" || unidadeCompra === "litro") return "ml";
  return unidadeCompra;
}

function formatQtd(qtd: number, unidade: string): string {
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

function normalizarCusto(custoBase: number, unidade: string): { valor: number; unidade: string } {
  if (unidade === "g")  return { valor: custoBase * 1000, unidade: "kg" };
  if (unidade === "ml") return { valor: custoBase * 1000, unidade: "L" };
  return { valor: custoBase, unidade };
}

function calcMediaPonderada(estoqueAtual: number, custoAtual: number, qtdComprada: number, valorTotal: number): number {
  const totalQtd = estoqueAtual + qtdComprada;
  if (totalQtd <= 0) return 0;
  if (estoqueAtual <= 0) return valorTotal / qtdComprada;
  return (estoqueAtual * custoAtual + valorTotal) / totalQtd;
}

function labelUnidadeCompra(u: string): string {
  const map: Record<string, string> = { g: "Gramas (g)", kg: "Quilogramas (kg)", ml: "Mililitros (ml)", l: "Litros (L)", unidade: "Unidade" };
  return map[u] ?? u;
}

// ─── Design System (themed) ───────────────────────────────────────────────────
import { CardOS, ButtonOS, InputOS, LabelOS, BadgeOS, ModalOS, SelectOS, SwitchOS } from "@/utils/themeDesignSystem";

// ─── Main Component ───────────────────────────────────────────────────────────

export default function Insumos() {
  const { usuario, loading } = useAuth();
  const queryClient = useQueryClient();
  const { podeCriar } = useLimitePlano();

  // State declarations lines 88-111
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [nome, setNome] = useState("");
  const [unidadeCompra, setUnidadeCompra] = useState("unidade");
  const [novoQtdPorEmb, setNovoQtdPorEmb] = useState("");
  const [novoNumEmb, setNovoNumEmb] = useState("");
  const [novoValorTotal, setNovoValorTotal] = useState(0);
  const [estoqueMinimo, setEstoqueMinimo] = useState("0");
  const [controlaEstoque, setControlaEstoque] = useState(true);
  const [novoValidade, setNovoValidade] = useState("");

  const [reposicaoOpen, setReposicaoOpen] = useState(false);
  const [reposicaoInsumo, setReposicaoInsumo] = useState<Insumo | null>(null);
  const [repUnidadeCompra, setRepUnidadeCompra] = useState("g");
  const [repQtdPorEmb, setRepQtdPorEmb] = useState("");
  const [repNumEmb, setRepNumEmb] = useState("");
  const [repValorTotal, setRepValorTotal] = useState(0);
  const [repValidade, setRepValidade] = useState("");
  const [repLote, setRepLote] = useState("");

  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [excluirInsumo, setExcluirInsumo] = useState<Insumo | null>(null);

  // ── Queries ──────────────────────────────────────────────────────────────────

  const { data: insumos = [], isLoading } = useQuery({
    queryKey: ["insumos", usuario?.estabelecimento_id],
    enabled: !!usuario,
    queryFn: async () => {
      const { data, error } = await supabase.from("insumos").select("*").eq("estabelecimento_id", usuario!.estabelecimento_id).order("nome");
      if (error) throw error;
      return data as Insumo[];
    },
  });

  const { data: dependencias = {} } = useQuery<Record<string, string[]>>({
    queryKey: ["insumo-dependencias", usuario?.estabelecimento_id],
    enabled: !!usuario,
    queryFn: async () => {
      const prodIds = await supabase.from("produtos").select("id").eq("estabelecimento_id", usuario!.estabelecimento_id).eq("ativo", true).then(r => r.data?.map((p: any) => p.id) ?? []);
      if (prodIds.length === 0) return {};
      const { data, error } = await supabase.from("produto_insumos").select("insumo_id, produtos(nome)").in("produto_id", prodIds);
      if (error) return {};
      const map: Record<string, string[]> = {};
      for (const row of (data ?? [])) {
        if (!map[(row as any).insumo_id]) map[(row as any).insumo_id] = [];
        const nomeProd = ((row as any).produtos as any)?.nome;
        if (nomeProd) map[(row as any).insumo_id].push(nomeProd);
      }
      return map;
    },
  });

  const { data: lotesMap = {} } = useQuery<Record<string, { data_validade: string }>>({
    queryKey: ["lotes-insumos-validade", usuario?.estabelecimento_id],
    enabled: !!usuario,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("lotes_insumos")
        .select("insumo_id, data_validade")
        .eq("estabelecimento_id", usuario!.estabelecimento_id)
        .eq("ativo", true)
        .order("data_validade", { ascending: true });
      if (error) return {};
      const map: Record<string, { data_validade: string }> = {};
      for (const row of (data ?? [])) {
        if (!map[row.insumo_id]) map[row.insumo_id] = { data_validade: row.data_validade };
      }
      return map;
    },
  });

  // ── Mutations ─────────────────────────────────────────────────────────────────

  const saveMutation = useMutation({
    mutationFn: async () => {
      if (!editId && !podeCriar("max_insumos", insumos.length)) return;
      const qtdPorEmbRaw = parseFloat(novoQtdPorEmb);
      const numEmb = parseFloat(novoNumEmb) || 1;
      const valor = novoValorTotal;
      if (!qtdPorEmbRaw || qtdPorEmbRaw <= 0) throw new Error("Informe a quantidade por embalagem");
      if (valor <= 0) throw new Error("Informe um valor pago válido");

      if (editId) {
        const { error } = await supabase.from("insumos").update({
          nome,
          estoque_minimo: toBase(parseFloat(estoqueMinimo) || 0, unidadeCompra),
          controla_estoque: controlaEstoque,
        }).eq("id", editId);
        if (error) throw error;
      } else {
        const qtdPorEmbBase = toBase(qtdPorEmbRaw, unidadeCompra);
        const qtdTotalBase = qtdPorEmbBase * numEmb;
        const custoUnitario = valor / qtdTotalBase;
        const unidadeSalvar = unidadeBase(unidadeCompra);

        const { data: insumo, error: errInsumo } = await supabase.from("insumos").insert({
          estabelecimento_id: usuario!.estabelecimento_id,
          nome,
          unidade_medida: unidadeSalvar,
          custo_unitario_atual: custoUnitario,
          estoque_atual: qtdTotalBase,
          estoque_minimo: toBase(parseFloat(estoqueMinimo) || 0, unidadeCompra),
          controla_estoque: controlaEstoque,
        }).select().single();
        if (errInsumo) throw errInsumo;

        const { error: errCompra } = await supabase.from("compras_insumos").insert({
          insumo_id: (insumo as any).id,
          estabelecimento_id: usuario!.estabelecimento_id,
          quantidade_por_unidade_compra: qtdPorEmbBase,
          valor_pago_por_unidade_compra: valor / numEmb,
          quantidade_comprada: numEmb,
          custo_unitario_calculado: custoUnitario,
          estoque_adicionado: qtdTotalBase,
          usuario_id: usuario!.id,
        });
        if (errCompra) throw errCompra;

        if (novoValidade) {
          await supabase.from("lotes_insumos").insert({
            insumo_id: (insumo as any).id,
            estabelecimento_id: usuario!.estabelecimento_id,
            quantidade: qtdTotalBase,
            custo_unitario: custoUnitario,
            data_validade: novoValidade,
            usuario_id: usuario!.id,
          });
        }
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

  const reposicaoMutation = useMutation({
    mutationFn: async () => {
      if (!reposicaoInsumo) return;
      const qtdPorEmbRaw = parseFloat(repQtdPorEmb);
      const numEmb = parseFloat(repNumEmb) || 1;
      const valor = repValorTotal;
      if (!qtdPorEmbRaw || qtdPorEmbRaw <= 0) throw new Error("Informe a quantidade por embalagem");
      if (valor <= 0) throw new Error("Informe um valor total válido");

      const qtdPorEmbBase = toBase(qtdPorEmbRaw, repUnidadeCompra);
      const qtdTotalBase = qtdPorEmbBase * numEmb;
      const novoCusto = calcMediaPonderada(reposicaoInsumo.estoque_atual, reposicaoInsumo.custo_unitario_atual, qtdTotalBase, valor);
      const novoEstoque = reposicaoInsumo.estoque_atual + qtdTotalBase;

      const { error: errUpd } = await supabase.from("insumos").update({ custo_unitario_atual: novoCusto, estoque_atual: novoEstoque }).eq("id", reposicaoInsumo.id);
      if (errUpd) throw errUpd;

      const { error: errComp } = await supabase.from("compras_insumos").insert({
        insumo_id: reposicaoInsumo.id, estabelecimento_id: usuario!.estabelecimento_id,
        quantidade_por_unidade_compra: qtdPorEmbBase, valor_pago_por_unidade_compra: valor / numEmb,
        quantidade_comprada: numEmb, custo_unitario_calculado: novoCusto,
        estoque_adicionado: qtdTotalBase, usuario_id: usuario!.id,
      });
      if (errComp) throw errComp;

      if (repValidade) {
        const custoUnitLote = qtdTotalBase > 0 ? valor / qtdTotalBase : novoCusto;
        const { error: errLote } = await supabase.from("lotes_insumos").insert({
          insumo_id: reposicaoInsumo.id, estabelecimento_id: usuario!.estabelecimento_id,
          quantidade: qtdTotalBase, custo_unitario: custoUnitLote,
          data_validade: repValidade, lote: repLote || null, usuario_id: usuario!.id,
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

  const [confirmExcluir, setConfirmExcluir] = useState(false);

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
      setConfirmExcluir(false);
      setExpandedId(null);
    },
    onError: (e: Error) => { toast.error(e.message); setConfirmExcluir(false); },
  });

  // ── Helpers de UI ─────────────────────────────────────────────────────────────

  const resetForm = () => {
    setDialogOpen(false); setEditId(null); setNome(""); setUnidadeCompra("unidade");
    setNovoQtdPorEmb(""); setNovoNumEmb(""); setNovoValorTotal(0); setEstoqueMinimo("0"); setControlaEstoque(true); setNovoValidade("");
  };

  const openEdit = (ins: Insumo) => {
    setEditId(ins.id); setNome(ins.nome); setUnidadeCompra(ins.unidade_medida);
    setEstoqueMinimo(String(ins.estoque_minimo)); setControlaEstoque(ins.controla_estoque);
    setNovoQtdPorEmb(""); setNovoNumEmb(""); setNovoValorTotal(0);
    setDialogOpen(true);
  };

  const openReposicao = (ins: Insumo) => {
    setReposicaoInsumo(ins);
    setRepUnidadeCompra(ins.unidade_medida === "g" ? "kg" : ins.unidade_medida === "ml" ? "l" : ins.unidade_medida);
    setRepQtdPorEmb(""); setRepNumEmb(""); setRepValorTotal(0); setRepValidade(""); setRepLote("");
    setReposicaoOpen(true);
  };

  // ── Guards ────────────────────────────────────────────────────────────────────
  if (!usuario) return <Navigate to="/login" replace />;
  if (usuario.tipo !== "admin") return <Navigate to="/" replace />;

  // ── Derived ───────────────────────────────────────────────────────────────────

  const getStatus = (ins: Insumo) => {
    if (!ins.controla_estoque) return "ok";
    if (ins.estoque_atual <= 0) return "critico";
    if (ins.estoque_atual <= ins.estoque_minimo) return "baixo";
    return "ok";
  };

  const statusConfig = {
    ok:      { label: "Normal",  Icon: CheckCircle,   cls: "text-primary", badgeVariant: "success" },
    baixo:   { label: "Atenção", Icon: AlertTriangle, cls: "text-amber-400", badgeVariant: "warning" },
    critico: { label: "Crítico", Icon: XCircle,       cls: "text-red-400",   badgeVariant: "danger" },
  };

  // Previews — novo insumo
  const novoQtdPorEmbNum = parseFloat(novoQtdPorEmb) || 0;
  const novoNumEmbNum = parseFloat(novoNumEmb) || 1;
  const novoQtdPorEmbBase = toBase(novoQtdPorEmbNum, unidadeCompra);
  const novoQtdTotalBase = novoQtdPorEmbBase * novoNumEmbNum;
  const novoValorNum = novoValorTotal;
  const novoCustoPreview = novoQtdTotalBase > 0 && novoValorNum > 0 ? novoValorNum / novoQtdTotalBase : null;
  const unidadeBaseCadastro = unidadeBase(unidadeCompra);

  // Previews — reposição
  const repQtdPorEmbNum = parseFloat(repQtdPorEmb) || 0;
  const repNumEmbNum = parseFloat(repNumEmb) || 1;
  const repQtdPorEmbBase = toBase(repQtdPorEmbNum, repUnidadeCompra);
  const repQtdTotalBase = repQtdPorEmbBase * repNumEmbNum;
  const repValorNum = repValorTotal;
  const repMediaPonderada = repQtdTotalBase > 0 && repValorNum > 0 && reposicaoInsumo
    ? calcMediaPonderada(reposicaoInsumo.estoque_atual, reposicaoInsumo.custo_unitario_atual, repQtdTotalBase, repValorNum)
    : null;

  const repOpcoesUnidade = reposicaoInsumo
    ? (reposicaoInsumo.unidade_medida === "g" ? ["g", "kg"] : reposicaoInsumo.unidade_medida === "ml" ? ["ml", "l"] : [reposicaoInsumo.unidade_medida])
    : ["unidade"];

  return (
    <div className="min-h-full bg-background text-foreground font-sans selection:bg-primary/30 selection:text-primary pb-20 overscroll-contain relative">

      {/* Header */}
      <header className="border-b border-border bg-background/80 backdrop-blur-md sticky top-0 z-10 px-6 py-4 flex items-center gap-4">
        <Link to="/configuracoes">
          <ButtonOS variant="outline" size="icon" className="h-10 w-10 shrink-0 rounded-xl">
            <ArrowLeft className="h-5 w-5" />
          </ButtonOS>
        </Link>
        <div className="flex-1 min-w-0">
          <h1 className="text-xl font-bold text-foreground tracking-tight">Gestão de Insumos</h1>
          <p className="text-[10px] font-medium text-muted-foreground uppercase tracking-widest mt-0.5">Inventário Base e Matéria-Prima</p>
        </div>
        <UsageBadge chave="insumos" className="mr-2" />
        <ButtonOS size="sm" onClick={() => { resetForm(); setDialogOpen(true); }} className="gap-2 shrink-0" data-tour="novo-insumo">
          <Plus className="h-4 w-4" /> Novo Insumo
        </ButtonOS>
      </header>

      <main className="max-w-4xl mx-auto p-6 space-y-6">

        {/* Stats */}
        {insumos.length > 0 && (
          <div className="grid grid-cols-3 gap-4">
            <div className="bg-primary/5 border border-primary/20 rounded-[2rem] p-5 flex flex-col items-center justify-center text-center">
              <p className="text-[10px] text-muted-foreground uppercase tracking-widest font-bold mb-2">Normal</p>
              <p className="text-3xl font-extrabold text-primary">{insumos.filter(i => getStatus(i) === "ok").length}</p>
            </div>
            <div className="bg-amber-400/5 border border-amber-400/20 rounded-[2rem] p-5 flex flex-col items-center justify-center text-center">
              <p className="text-[10px] text-muted-foreground uppercase tracking-widest font-bold mb-2">Atenção</p>
              <p className="text-3xl font-extrabold text-amber-400">{insumos.filter(i => getStatus(i) === "baixo").length}</p>
            </div>
            <div className="bg-red-500/5 border border-red-500/20 rounded-[2rem] p-5 flex flex-col items-center justify-center text-center">
              <p className="text-[10px] text-red-400/80 uppercase tracking-widest font-bold mb-2">Crítico</p>
              <p className="text-3xl font-extrabold text-red-400">{insumos.filter(i => getStatus(i) === "critico").length}</p>
            </div>
          </div>
        )}

        {/* Lista */}
        <div className="bg-card border border-border rounded-[2rem] overflow-hidden" data-tour="lista-insumos">
          <div className="p-5 border-b border-border bg-muted/30">
            <h3 className="text-foreground font-extrabold tracking-tight flex items-center gap-2">
              <Boxes className="h-5 w-5 text-primary" /> Insumos Cadastrados
            </h3>
            <p className="text-[10px] text-muted-foreground uppercase tracking-widest font-bold mt-1">({insumos.length} ingredientes base)</p>
          </div>

          <div className="p-4 space-y-3">
            {isLoading ? (
              <div className="py-12 flex justify-center"><p className="text-muted-foreground font-bold uppercase tracking-widest text-xs animate-pulse">A Carregar Inventário...</p></div>
            ) : insumos.length === 0 ? (
              <div className="text-center py-12 px-4 space-y-4">
                <div className="w-16 h-16 bg-muted rounded-full flex items-center justify-center mx-auto"><Package className="h-8 w-8 text-muted-foreground" /></div>
                <p className="text-base font-extrabold text-foreground">Nenhum Insumo Cadastrado</p>
                <p className="text-xs font-medium text-muted-foreground max-w-sm mx-auto leading-relaxed">Comece por adicionar as suas matérias-primas e ingredientes para controlar o custo e o stock da sua cozinha.</p>
              </div>
            ) : (
              insumos.map((ins) => {
                const status = getStatus(ins);
                const cfg = statusConfig[status];
                const { Icon } = cfg;
                const deps = dependencias[ins.id] ?? [];
                const expanded = expandedId === ins.id;
                const custoNorm = normalizarCusto(ins.custo_unitario_atual, ins.unidade_medida);

                return (
                  <div key={ins.id} className={`rounded-2xl border transition-colors ${expanded ? "bg-accent border-border" : "bg-card border-border hover:border-primary/30"}`}>
                    <div className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 cursor-pointer" onClick={() => setExpandedId(expanded ? null : ins.id)}>
                      <div className="flex items-center gap-4 flex-1 min-w-0">
                        <div className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 border bg-muted border-border ${cfg.cls}`}>
                          <Icon className="h-5 w-5" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-base font-bold text-foreground truncate">{ins.nome}</p>
                          <div className="flex items-center gap-2 mt-1 flex-wrap">
                            <span className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">{formatBRL(custoNorm.valor)} / {custoNorm.unidade}</span>
                            {ins.controla_estoque && (
                              <>
                                <span className="w-1 h-1 rounded-full bg-border" />
                                <span className={`text-[10px] font-bold uppercase tracking-widest ${status !== "ok" ? cfg.cls : "text-muted-foreground"}`}>
                                  Estoque: {formatQtd(ins.estoque_atual, ins.unidade_medida)}
                                </span>
                              </>
                            )}
                          </div>
                          {status !== "ok" && deps.length > 0 && (
                            <p className={`text-[10px] font-bold uppercase tracking-widest mt-1.5 ${status === "critico" ? "text-red-500" : "text-amber-500"}`}>
                              Afeta: {deps.slice(0, 3).join(", ")}{deps.length > 3 ? "..." : ""}
                            </p>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center gap-3 shrink-0 pl-14 sm:pl-0">
                        <BadgeOS variant={cfg.badgeVariant}>{cfg.label}</BadgeOS>
                        <div className="w-8 h-8 rounded-full flex items-center justify-center bg-muted text-muted-foreground">
                          {expanded ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
                        </div>
                      </div>
                    </div>

                    {expanded && (
                      <div className="px-4 pb-4 pt-2">
                        <div className="border-t border-border pt-4">
                          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-5">
                            <div className="bg-card p-3 rounded-xl border border-border">
                              <span className="block text-[10px] font-bold text-muted-foreground uppercase tracking-widest mb-1">Unidade Base</span>
                              <span className="font-bold text-foreground">{ins.unidade_medida}</span>
                            </div>
                            <div className="bg-card p-3 rounded-xl border border-border">
                              <span className="block text-[10px] font-bold text-muted-foreground uppercase tracking-widest mb-1">Custo Médio</span>
                              <span className="font-bold text-foreground">{formatBRL(custoNorm.valor)}/{custoNorm.unidade}</span>
                            </div>
                            {ins.controla_estoque && (
                              <>
                                <div className="bg-card p-3 rounded-xl border border-border">
                                  <span className="block text-[10px] font-bold text-muted-foreground uppercase tracking-widest mb-1">Stock Atual</span>
                                  <span className={`font-bold ${status !== "ok" ? cfg.cls : "text-foreground"}`}>{formatQtd(ins.estoque_atual, ins.unidade_medida)}</span>
                                </div>
                                <div className="bg-card p-3 rounded-xl border border-border">
                                  <span className="block text-[10px] font-bold text-muted-foreground uppercase tracking-widest mb-1">Stock Mínimo</span>
                                  <span className="font-bold text-foreground">{formatQtd(ins.estoque_minimo, ins.unidade_medida)}</span>
                                </div>
                              </>
                            )}
                          </div>
                          {(() => {
                            const lote = lotesMap[ins.id];
                            if (!lote) return null;
                            const validade = new Date(lote.data_validade + "T00:00:00");
                            const hoje = getDataBrasilia(); hoje.setHours(0, 0, 0, 0);
                            const diffDias = Math.ceil((validade.getTime() - hoje.getTime()) / (1000 * 60 * 60 * 24));
                            const vencido = diffDias < 0;
                            const proximo = diffDias >= 0 && diffDias <= 7;
                            return (
                              <div className={`mb-5 p-3 rounded-xl border flex items-center gap-3 ${vencido ? "bg-red-500/10 border-red-500/20 text-red-400" : proximo ? "bg-amber-400/10 border-amber-400/20 text-amber-400" : "bg-muted border-border text-muted-foreground"}`}>
                                <Clock className="h-4 w-4 shrink-0" />
                                <span className="text-xs font-medium">
                                  Lote mais antigo vence em: <strong>{format(validade, "dd/MM/yyyy")}</strong> ({vencido ? "VENCIDO" : `${diffDias} dias`})
                                </span>
                              </div>
                            );
                          })()}
                          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-2 sm:gap-3">
                            <ButtonOS size="sm" onClick={() => openReposicao(ins)} className="gap-2 w-full sm:w-auto">
                              <Plus className="h-4 w-4" /> Repor Estoque
                            </ButtonOS>
                            <ButtonOS size="sm" variant="outline" onClick={() => openEdit(ins)} className="gap-2 w-full sm:w-auto">
                              <Pencil className="h-4 w-4 text-muted-foreground" /> Editar
                            </ButtonOS>
                            <ButtonOS size="sm" variant="outline" className="gap-2 border-red-500/20 text-red-400 hover:bg-red-500/10 w-full sm:w-auto" onClick={() => { setExcluirInsumo(ins); setConfirmExcluir(true); }}>
                              <Trash2 className="h-4 w-4" /> Excluir
                            </ButtonOS>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
      </main>

      {/* ── Modal: Novo / Editar ──────────────────────────────────────────────── */}
      <ModalOS open={dialogOpen} onClose={resetForm} title={editId ? "Editar Insumo" : "Novo Insumo"} headerIcon={Package}
        footer={
          <>
            <ButtonOS variant="ghost" onClick={resetForm}>Cancelar</ButtonOS>
            <ButtonOS onClick={() => saveMutation.mutate()} disabled={saveMutation.isPending} className="sm:w-auto w-full">
              {saveMutation.isPending ? "A Guardar..." : editId ? "Guardar Alterações" : "Adicionar ao Estoque"}
            </ButtonOS>
          </>
        }
      >
        <div className="space-y-6">
          <div className="space-y-2">
            <LabelOS>Nome do Insumo</LabelOS>
            <InputOS value={nome} onChange={(e: any) => setNome(e.target.value)} placeholder="Ex: Farinha de Trigo, Leite, Ovos..." maxLength={60} />
          </div>

          {!editId && (
            <div className="p-5 rounded-2xl bg-primary/5 border border-primary/20 space-y-4">
              <div className="flex items-center gap-2 text-primary mb-2">
                <ShoppingCart className="h-4 w-4" />
                <span className="text-xs font-extrabold uppercase tracking-widest">Detalhes da Compra (Entrada Inicial)</span>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <LabelOS>Qtd. Embalagem</LabelOS>
                  <div className="relative">
                    <InputOS type="number" step="0.001" value={novoQtdPorEmb} onChange={(e: any) => setNovoQtdPorEmb(e.target.value)} placeholder="Ex: 1" className="pr-16" />
                    <div className="absolute right-1 top-1 bottom-1 w-14">
                      <select value={unidadeCompra} onChange={(e) => setUnidadeCompra(e.target.value)} className="w-full h-full bg-transparent text-[10px] font-bold text-muted-foreground uppercase text-center focus:outline-none cursor-pointer">
                        {UNIDADES_COMPRA.map(u => <option key={u} value={u}>{u}</option>)}
                      </select>
                    </div>
                  </div>
                </div>
                <div className="space-y-2">
                  <LabelOS>Nº Embalagens</LabelOS>
                  <InputOS type="number" step="1" value={novoNumEmb} onChange={(e: any) => setNovoNumEmb(e.target.value)} placeholder="Ex: 5" />
                </div>
              </div>
              <div className="space-y-2">
                <LabelOS>Valor Total Pago (R$)</LabelOS>
                <CurrencyInput value={novoValorTotal} onChange={setNovoValorTotal} className="text-lg font-bold" />
              </div>
              <div className="space-y-2">
                <LabelOS>Validade (Opcional)</LabelOS>
                <InputOS type="date" value={novoValidade} onChange={(e: any) => setNovoValidade(e.target.value)} />
              </div>
              {novoCustoPreview !== null && (
                <div className="pt-3 border-t border-border flex justify-between items-center text-xs">
                  <span className="text-muted-foreground font-medium">Custo Unitário Estimado</span>
                  <span className="text-primary font-bold">{formatBRL(novoCustoPreview)} / {unidadeBaseCadastro}</span>
                </div>
              )}
            </div>
          )}

          <div className="p-5 rounded-2xl bg-muted border border-border space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <LabelOS className="mb-0">Controlar Estoque?</LabelOS>
                <p className="text-[10px] text-muted-foreground mt-1">Se desativado, o sistema não debitará quantidades.</p>
              </div>
              <SwitchOS checked={controlaEstoque} onCheckedChange={setControlaEstoque} />
            </div>
            {controlaEstoque && (
              <div className="space-y-2 pt-2">
                <LabelOS>Estoque Mínimo (Alerta)</LabelOS>
                <div className="flex items-center gap-2">
                  <InputOS type="number" step="0.001" value={estoqueMinimo} onChange={(e: any) => setEstoqueMinimo(e.target.value)} />
                  <span className="text-xs font-bold text-muted-foreground uppercase">{editId ? insumos.find(i => i.id === editId)?.unidade_medida : unidadeBase(unidadeCompra)}</span>
                </div>
              </div>
            )}
          </div>
        </div>
      </ModalOS>

      {/* ── Modal: Reposição ─────────────────────────────────────────────────── */}
      <ModalOS open={reposicaoOpen} onClose={() => setReposicaoOpen(false)} title={`Repor Estoque: ${reposicaoInsumo?.nome}`} headerIcon={Plus}
        footer={
          <>
            <ButtonOS variant="ghost" onClick={() => setReposicaoOpen(false)}>Cancelar</ButtonOS>
            <ButtonOS onClick={() => reposicaoMutation.mutate()} disabled={reposicaoMutation.isPending} className="sm:w-auto w-full">
              {reposicaoMutation.isPending ? "A Processar..." : "Confirmar Entrada"}
            </ButtonOS>
          </>
        }
      >
        <div className="space-y-5">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <LabelOS>Qtd. por Embalagem</LabelOS>
              <div className="relative">
                <InputOS type="number" step="0.001" value={repQtdPorEmb} onChange={(e: any) => setRepQtdPorEmb(e.target.value)} placeholder="Ex: 1" className="pr-16" />
                <div className="absolute right-1 top-1 bottom-1 w-14 flex items-center justify-center border-l border-border">
                  {repOpcoesUnidade.length > 1 ? (
                    <select value={repUnidadeCompra} onChange={(e) => setRepUnidadeCompra(e.target.value)} className="w-full h-full bg-transparent text-[10px] font-bold text-muted-foreground uppercase text-center focus:outline-none cursor-pointer">
                      {repOpcoesUnidade.map(u => <option key={u} value={u}>{labelUnidadeCompra(u)}</option>)}
                    </select>
                  ) : (
                    <span className="text-[10px] font-bold text-muted-foreground uppercase">{repUnidadeCompra}</span>
                  )}
                </div>
              </div>
            </div>
            <div className="space-y-2">
              <LabelOS>Nº Embalagens</LabelOS>
              <InputOS type="number" step="1" value={repNumEmb} onChange={(e: any) => setRepNumEmb(e.target.value)} placeholder="Ex: 5" />
            </div>
          </div>
          <div className="space-y-2">
            <LabelOS>Valor Total Pago (R$)</LabelOS>
            <CurrencyInput value={repValorTotal} onChange={setRepValorTotal} className="text-lg font-bold" />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <LabelOS>Validade (Opcional)</LabelOS>
              <InputOS type="date" value={repValidade} onChange={(e: any) => setRepValidade(e.target.value)} />
            </div>
            <div className="space-y-2">
              <LabelOS>Lote (Opcional)</LabelOS>
              <InputOS value={repLote} onChange={(e: any) => setRepLote(e.target.value)} placeholder="Ex: L001" />
            </div>
          </div>
          {repMediaPonderada !== null && (
            <div className="pt-3 border-t border-border flex justify-between items-center text-xs">
              <span className="text-muted-foreground font-medium">Novo Custo Médio</span>
              <span className="text-primary font-bold">{formatBRL(repMediaPonderada)} / {reposicaoInsumo?.unidade_medida}</span>
            </div>
          )}
        </div>
      </ModalOS>

      {/* ── Modal: Excluir Insumo ───────────────────────────────────────────── */}
      <ModalOS open={confirmExcluir && !!excluirInsumo} onClose={() => { setConfirmExcluir(false); setExcluirInsumo(null); }} title="Excluir Insumo"
        footer={
          <>
            <ButtonOS variant="ghost" onClick={() => { setConfirmExcluir(false); setExcluirInsumo(null); }}>Cancelar</ButtonOS>
            <ButtonOS variant="danger" onClick={() => { if (excluirInsumo) excluirMutation.mutate(excluirInsumo.id); }} disabled={excluirMutation.isPending}>
              {excluirMutation.isPending ? "Excluindo..." : "Excluir"}
            </ButtonOS>
          </>
        }
      >
        <p className="text-sm text-muted-foreground">Tem certeza que deseja excluir <strong className="text-foreground">{excluirInsumo?.nome}</strong>? Esta ação não pode ser desfeita.</p>
      </ModalOS>
    </div>
  );
}
