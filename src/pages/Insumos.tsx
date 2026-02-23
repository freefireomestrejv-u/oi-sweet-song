import { useState } from "react";
import { useAuth } from "@/hooks/useAuth";
import { Navigate, Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  ArrowLeft, Plus, Pencil, Trash2, ChevronDown, ChevronRight, Boxes,
  Package, Scale, AlertTriangle, CheckCircle, XCircle, ShoppingCart, X,
} from "lucide-react";
import { formatBRL } from "@/utils/format";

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

// ─── Design System ────────────────────────────────────────────────────────────

const CardOS = ({ children, className = "", onClick }: { children: React.ReactNode; className?: string; onClick?: () => void }) => (
  <div onClick={onClick} className={`rounded-[2rem] flex flex-col relative overflow-hidden ${className}`}>{children}</div>
);

const ButtonOS = ({ children, variant = "default", size = "default", className = "", ...props }: any) => {
  const base = "inline-flex items-center justify-center font-bold transition-all focus-visible:outline-none disabled:opacity-50 disabled:pointer-events-none rounded-full";
  const sizes: Record<string, string> = { default: "h-12 px-6 py-2 text-sm", sm: "h-10 px-5 text-xs", icon: "h-10 w-10" };
  const variants: Record<string, string> = {
    default: "bg-[#a3e635] text-zinc-950 hover:bg-[#92cf2f] shadow-[0_0_15px_rgba(163,230,53,0.2)]",
    outline: "border border-white/10 bg-transparent text-white hover:bg-white/5",
    ghost: "text-zinc-400 hover:text-white hover:bg-white/5",
    danger: "bg-red-500 text-white hover:bg-red-600",
  };
  return <button className={`${base} ${sizes[size]} ${variants[variant] ?? variants.default} ${className}`} {...props}>{children}</button>;
};

const InputOS = ({ className = "", ...props }: any) => (
  <input className={`flex h-12 w-full rounded-2xl border border-white/10 bg-[#0a0a0a] px-4 py-2 text-sm font-bold text-white focus:outline-none focus:border-[#a3e635] focus:ring-1 focus:ring-[#a3e635] transition-all ${className}`} {...props} />
);

const LabelOS = ({ children, className = "" }: { children: React.ReactNode; className?: string }) => (
  <label className={`text-[10px] font-bold uppercase tracking-widest text-zinc-500 mb-2 block ${className}`}>{children}</label>
);

const BadgeOS = ({ children, variant = "default", className = "" }: { children: React.ReactNode; variant?: string; className?: string }) => {
  const variants: Record<string, string> = {
    default: "bg-white/10 text-zinc-300",
    success: "bg-[#a3e635]/20 text-[#a3e635] border border-[#a3e635]/30",
    warning: "bg-amber-400/10 text-amber-400 border border-amber-400/20",
    danger: "bg-red-500/20 text-red-400 border border-red-500/30",
  };
  return <span className={`px-2.5 py-1 text-[10px] uppercase tracking-widest font-bold rounded-md ${variants[variant] ?? variants.default} ${className}`}>{children}</span>;
};

const ModalOS = ({ open, onClose, title, children, footer, headerIcon: HeaderIcon }: { open: boolean; onClose: () => void; title: string; children: React.ReactNode; footer: React.ReactNode; headerIcon?: React.ElementType }) => {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-[#141414] border border-white/10 rounded-[2rem] w-full max-w-lg max-h-[90vh] overflow-hidden flex flex-col shadow-2xl">
        <div className="p-6 border-b border-white/5 flex items-center justify-between bg-black/20 shrink-0">
          <div className="flex items-center gap-3">
            {HeaderIcon && <HeaderIcon className="h-5 w-5 text-[#a3e635]" />}
            <h2 className="text-xl font-extrabold text-white tracking-tight">{title}</h2>
          </div>
          <button onClick={onClose} className="p-2 text-zinc-500 hover:text-white transition-colors rounded-full hover:bg-white/5 shrink-0"><X className="h-5 w-5" /></button>
        </div>
        <div className="p-6 space-y-6 overflow-y-auto">{children}</div>
        <div className="p-6 border-t border-white/5 bg-black/20 flex flex-col sm:flex-row justify-end gap-3 shrink-0">{footer}</div>
      </div>
    </div>
  );
};

const SelectOS = ({ value, onChange, options, disabled = false, className = "" }: { value: string; onChange: (v: string) => void; options: { value: string; label: string }[]; disabled?: boolean; className?: string }) => {
  const [open, setOpen] = useState(false);
  const selected = options.find(o => o.value === value);
  return (
    <div className={`relative ${className}`}>
      <button
        type="button"
        disabled={disabled}
        onClick={() => setOpen(!open)}
        className={`flex h-12 w-full items-center justify-between rounded-2xl border border-white/10 bg-[#0a0a0a] px-4 py-2 text-sm font-bold text-white focus:outline-none focus:border-[#a3e635] transition-all cursor-pointer disabled:opacity-50`}
      >
        <span className="truncate">{selected?.label ?? "Selecione"}</span>
        <svg className={`h-4 w-4 text-zinc-500 shrink-0 transition-transform ${open ? "rotate-180" : ""}`} fill="none" viewBox="0 0 20 20"><path stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" d="M6 8l4 4 4-4"/></svg>
      </button>
      {open && (
        <div className="absolute z-50 mt-1 w-full rounded-2xl border border-white/10 bg-[#141414] shadow-2xl overflow-hidden max-h-60 overflow-y-auto">
          {options.map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() => { onChange(opt.value); setOpen(false); }}
              className={`w-full text-left px-4 py-3 text-sm font-bold transition-colors hover:bg-white/5 ${opt.value === value ? "text-[#a3e635] bg-[#a3e635]/5" : "text-white"}`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
};

const SwitchOS = ({ checked, onCheckedChange }: { checked: boolean; onCheckedChange: (v: boolean) => void }) => (
  <button
    type="button" role="switch" aria-checked={checked}
    onClick={() => onCheckedChange(!checked)}
    className={`w-12 h-6 rounded-full transition-colors relative flex items-center px-1 ${checked ? "bg-[#a3e635]" : "bg-white/10"}`}
  >
    <span className={`w-4 h-4 bg-white rounded-full transition-transform shadow-sm ${checked ? "translate-x-6" : "translate-x-0"}`} />
  </button>
);

// ─── Main Component ───────────────────────────────────────────────────────────

export default function Insumos() {
  const { usuario, loading } = useAuth();
  const queryClient = useQueryClient();

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [nome, setNome] = useState("");
  const [unidadeCompra, setUnidadeCompra] = useState("unidade");
  const [novoQtdPorEmb, setNovoQtdPorEmb] = useState("");
  const [novoNumEmb, setNovoNumEmb] = useState("");
  const [novoValorTotal, setNovoValorTotal] = useState("");
  const [estoqueMinimo, setEstoqueMinimo] = useState("0");
  const [controlaEstoque, setControlaEstoque] = useState(true);
  const [novoValidade, setNovoValidade] = useState("");

  const [reposicaoOpen, setReposicaoOpen] = useState(false);
  const [reposicaoInsumo, setReposicaoInsumo] = useState<Insumo | null>(null);
  const [repUnidadeCompra, setRepUnidadeCompra] = useState("g");
  const [repQtdPorEmb, setRepQtdPorEmb] = useState("");
  const [repNumEmb, setRepNumEmb] = useState("");
  const [repValorTotal, setRepValorTotal] = useState("");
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

        // Create lote with validade if provided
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
      const valor = parseFloat(repValorTotal);
      if (!qtdPorEmbRaw || qtdPorEmbRaw <= 0) throw new Error("Informe a quantidade por embalagem");
      if (!valor || valor <= 0) throw new Error("Informe um valor total válido");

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
    setNovoQtdPorEmb(""); setNovoNumEmb(""); setNovoValorTotal(""); setEstoqueMinimo("0"); setControlaEstoque(true); setNovoValidade("");
  };

  const openEdit = (ins: Insumo) => {
    setEditId(ins.id); setNome(ins.nome); setUnidadeCompra(ins.unidade_medida);
    setEstoqueMinimo(String(ins.estoque_minimo)); setControlaEstoque(ins.controla_estoque);
    setNovoQtdPorEmb(""); setNovoNumEmb(""); setNovoValorTotal("");
    setDialogOpen(true);
  };

  const openReposicao = (ins: Insumo) => {
    setReposicaoInsumo(ins);
    setRepUnidadeCompra(ins.unidade_medida === "g" ? "kg" : ins.unidade_medida === "ml" ? "l" : ins.unidade_medida);
    setRepQtdPorEmb(""); setRepNumEmb(""); setRepValorTotal(""); setRepValidade(""); setRepLote("");
    setReposicaoOpen(true);
  };

  // ── Guards ────────────────────────────────────────────────────────────────────

  if (loading) return <div className="min-h-screen bg-[#0a0a0a] flex items-center justify-center text-zinc-500 font-bold uppercase tracking-widest">A Carregar...</div>;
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
    ok:      { label: "Normal",  Icon: CheckCircle,   cls: "text-[#a3e635]", badgeVariant: "success" },
    baixo:   { label: "Atenção", Icon: AlertTriangle, cls: "text-amber-400", badgeVariant: "warning" },
    critico: { label: "Crítico", Icon: XCircle,       cls: "text-red-400",   badgeVariant: "danger" },
  };

  const stats = {
    ok:      insumos.filter(i => getStatus(i) === "ok").length,
    baixo:   insumos.filter(i => getStatus(i) === "baixo").length,
    critico: insumos.filter(i => getStatus(i) === "critico").length,
  };

  // Previews — novo insumo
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

  const repOpcoesUnidade = reposicaoInsumo
    ? (reposicaoInsumo.unidade_medida === "g" ? ["g", "kg"] : reposicaoInsumo.unidade_medida === "ml" ? ["ml", "l"] : [reposicaoInsumo.unidade_medida])
    : ["unidade"];

  return (
    <div className="min-h-screen bg-[#0a0a0a] text-zinc-200 font-sans selection:bg-[#a3e635]/30 selection:text-[#a3e635] pb-20 overscroll-contain">

      {/* Header */}
      <header className="border-b border-white/5 bg-[#0a0a0a]/80 backdrop-blur-md sticky top-0 z-10 px-6 py-4 flex items-center gap-4">
        <Link to="/configuracoes">
          <ButtonOS variant="outline" size="icon" className="h-10 w-10 shrink-0 border-white/10 rounded-xl">
            <ArrowLeft className="h-5 w-5" />
          </ButtonOS>
        </Link>
        <div className="flex-1 min-w-0">
          <h1 className="text-xl font-bold text-white tracking-tight">Gestão de Insumos</h1>
          <p className="text-[10px] font-medium text-zinc-500 uppercase tracking-widest mt-0.5">Inventário Base e Matéria-Prima</p>
        </div>
        <ButtonOS size="sm" onClick={() => { resetForm(); setDialogOpen(true); }} className="gap-2 shrink-0">
          <Plus className="h-4 w-4" /> Novo Insumo
        </ButtonOS>
      </header>

      <main className="max-w-4xl mx-auto p-6 space-y-6">

        {/* Stats */}
        {insumos.length > 0 && (
          <div className="grid grid-cols-3 gap-4">
            <div className="bg-[#a3e635]/5 border border-[#a3e635]/20 rounded-[2rem] p-5 flex flex-col items-center justify-center text-center">
              <p className="text-[10px] text-zinc-400 uppercase tracking-widest font-bold mb-2">Normal</p>
              <p className="text-3xl font-extrabold text-[#a3e635]">{stats.ok}</p>
            </div>
            <div className="bg-amber-400/5 border border-amber-400/20 rounded-[2rem] p-5 flex flex-col items-center justify-center text-center">
              <p className="text-[10px] text-zinc-400 uppercase tracking-widest font-bold mb-2">Atenção</p>
              <p className="text-3xl font-extrabold text-amber-400">{stats.baixo}</p>
            </div>
            <div className="bg-red-500/5 border border-red-500/20 rounded-[2rem] p-5 flex flex-col items-center justify-center text-center">
              <p className="text-[10px] text-red-400/80 uppercase tracking-widest font-bold mb-2">Crítico</p>
              <p className="text-3xl font-extrabold text-red-400">{stats.critico}</p>
            </div>
          </div>
        )}

        {/* Lista */}
        <div className="bg-[#141414]/80 border border-zinc-800 rounded-[2rem] overflow-hidden">
          <div className="p-5 border-b border-white/5 bg-[#141414]">
            <h3 className="text-white font-extrabold tracking-tight flex items-center gap-2">
              <Boxes className="h-5 w-5 text-[#a3e635]" /> Insumos Cadastrados
            </h3>
            <p className="text-[10px] text-zinc-500 uppercase tracking-widest font-bold mt-1">({insumos.length} ingredientes base)</p>
          </div>

          <div className="p-4 space-y-3">
            {isLoading ? (
              <div className="py-12 flex justify-center"><p className="text-zinc-500 font-bold uppercase tracking-widest text-xs animate-pulse">A Carregar Inventário...</p></div>
            ) : insumos.length === 0 ? (
              <div className="text-center py-12 px-4 space-y-4">
                <div className="w-16 h-16 bg-white/5 rounded-full flex items-center justify-center mx-auto"><Package className="h-8 w-8 text-zinc-600" /></div>
                <p className="text-base font-extrabold text-white">Nenhum Insumo Cadastrado</p>
                <p className="text-xs font-medium text-zinc-500 max-w-sm mx-auto leading-relaxed">Comece por adicionar as suas matérias-primas e ingredientes para controlar o custo e o stock da sua cozinha.</p>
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
                  <div key={ins.id} className={`rounded-2xl border transition-colors ${expanded ? "bg-[#1a1a1a] border-white/10" : "bg-black/20 border-white/5 hover:border-white/10"}`}>
                    <div className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 cursor-pointer" onClick={() => setExpandedId(expanded ? null : ins.id)}>
                      <div className="flex items-center gap-4 flex-1 min-w-0">
                        <div className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 border bg-white/5 border-white/5 ${cfg.cls}`}>
                          <Icon className="h-5 w-5" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-base font-bold text-white truncate">{ins.nome}</p>
                          <div className="flex items-center gap-2 mt-1 flex-wrap">
                            <span className="text-[10px] font-bold uppercase tracking-widest text-zinc-500">{formatBRL(custoNorm.valor)} / {custoNorm.unidade}</span>
                            {ins.controla_estoque && (
                              <>
                                <span className="w-1 h-1 rounded-full bg-zinc-700" />
                                <span className={`text-[10px] font-bold uppercase tracking-widest ${status !== "ok" ? cfg.cls : "text-zinc-500"}`}>
                                  Estoque: {formatQtd(ins.estoque_atual, ins.unidade_medida)}
                                </span>
                              </>
                            )}
                          </div>
                          {status !== "ok" && deps.length > 0 && (
                            <p className={`text-[10px] font-bold uppercase tracking-widest mt-1.5 ${status === "critico" ? "text-red-500" : "text-amber-500"}`}>
                              ⚠️ Afeta: {deps.slice(0, 3).join(", ")}{deps.length > 3 ? "..." : ""}
                            </p>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center gap-3 shrink-0 pl-14 sm:pl-0">
                        <BadgeOS variant={cfg.badgeVariant}>{cfg.label}</BadgeOS>
                        <div className="w-8 h-8 rounded-full flex items-center justify-center bg-white/5 text-zinc-400">
                          {expanded ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
                        </div>
                      </div>
                    </div>

                    {expanded && (
                      <div className="px-4 pb-4 pt-2">
                        <div className="border-t border-white/5 pt-4">
                          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-5">
                            <div className="bg-[#141414] p-3 rounded-xl border border-white/5">
                              <span className="block text-[10px] font-bold text-zinc-500 uppercase tracking-widest mb-1">Unidade Base</span>
                              <span className="font-bold text-white">{ins.unidade_medida}</span>
                            </div>
                            <div className="bg-[#141414] p-3 rounded-xl border border-white/5">
                              <span className="block text-[10px] font-bold text-zinc-500 uppercase tracking-widest mb-1">Custo Médio</span>
                              <span className="font-bold text-white">{formatBRL(custoNorm.valor)}/{custoNorm.unidade}</span>
                            </div>
                            {ins.controla_estoque && (
                              <>
                                <div className="bg-[#141414] p-3 rounded-xl border border-white/5">
                                  <span className="block text-[10px] font-bold text-zinc-500 uppercase tracking-widest mb-1">Stock Atual</span>
                                  <span className={`font-bold ${status !== "ok" ? cfg.cls : "text-white"}`}>{formatQtd(ins.estoque_atual, ins.unidade_medida)}</span>
                                </div>
                                <div className="bg-[#141414] p-3 rounded-xl border border-white/5">
                                  <span className="block text-[10px] font-bold text-zinc-500 uppercase tracking-widest mb-1">Stock Mínimo</span>
                                  <span className="font-bold text-white">{formatQtd(ins.estoque_minimo, ins.unidade_medida)}</span>
                                </div>
                              </>
                            )}
                          </div>
                          {(() => {
                            const lote = lotesMap[ins.id];
                            if (!lote) return null;
                            const validade = new Date(lote.data_validade + "T00:00:00");
                            const hoje = new Date(); hoje.setHours(0, 0, 0, 0);
                            const diffDias = Math.ceil((validade.getTime() - hoje.getTime()) / (1000 * 60 * 60 * 24));
                            const vencido = diffDias < 0;
                            const proximo = diffDias >= 0 && diffDias <= 7;
                            return (
                              <div className={`bg-[#141414] p-3 rounded-xl border mb-5 ${vencido ? "border-red-500/30" : proximo ? "border-amber-400/30" : "border-white/5"}`}>
                                <span className="block text-[10px] font-bold text-zinc-500 uppercase tracking-widest mb-1">Validade</span>
                                <span className={`font-bold text-sm ${vencido ? "text-red-400" : proximo ? "text-amber-400" : "text-white"}`}>
                                  {validade.toLocaleDateString("pt-BR")} · {vencido ? `Vencido há ${Math.abs(diffDias)} dia${Math.abs(diffDias) !== 1 ? "s" : ""}` : `Vence em ${diffDias} dia${diffDias !== 1 ? "s" : ""}`}
                                </span>
                              </div>
                            );
                          })()}
                          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 sm:gap-3">
                            <ButtonOS size="sm" onClick={() => openReposicao(ins)} className="gap-2 w-full sm:w-auto"><ShoppingCart className="h-4 w-4" /> Repor Estoque</ButtonOS>
                            <ButtonOS size="sm" variant="outline" onClick={() => openEdit(ins)} className="gap-2 border-white/10 text-white w-full sm:w-auto"><Pencil className="h-4 w-4 text-zinc-400" /> Editar</ButtonOS>
                            <ButtonOS size="sm" variant="outline" className="gap-2 border-red-500/20 text-red-400 hover:bg-red-500/10 w-full sm:w-auto" onClick={() => setExcluirInsumo(ins)}>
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

      {/* ── Modal: Cadastrar / Editar ─────────────────────────────────────────── */}
      <ModalOS
        open={dialogOpen} onClose={resetForm}
        title={editId ? "Editar Insumo" : "Novo Insumo"}
        headerIcon={Boxes}
        footer={
          <>
            <ButtonOS variant="ghost" onClick={resetForm}>Cancelar</ButtonOS>
            <ButtonOS onClick={() => saveMutation.mutate()} disabled={saveMutation.isPending} className="sm:w-auto w-full">
              {saveMutation.isPending ? "A Guardar..." : "Guardar Insumo"}
            </ButtonOS>
          </>
        }
      >
        <div className="space-y-6">
          <div className="space-y-2">
            <LabelOS>Designação do Insumo</LabelOS>
            <InputOS value={nome} onChange={(e: any) => setNome(e.target.value)} required placeholder="Ex: Farinha de trigo" maxLength={100} />
          </div>

          {!editId && (
            <div className="space-y-2">
              <LabelOS>Formato de Compra Padrão</LabelOS>
              <SelectOS value={unidadeCompra} onChange={setUnidadeCompra} options={UNIDADES_COMPRA.map(u => ({ value: u, label: labelUnidadeCompra(u) }))} />
              {(unidadeCompra === "kg" || unidadeCompra === "l") && (
                <p className="text-[10px] text-[#a3e635] font-bold uppercase tracking-widest mt-2 flex items-center gap-1">
                  <CheckCircle className="h-3.5 w-3.5" /> Será convertido automaticamente e armazenado em {unidadeBase(unidadeCompra)}
                </p>
              )}
            </div>
          )}

          {!editId && (
            <div className="p-5 rounded-2xl bg-[#a3e635]/5 border border-[#a3e635]/20 space-y-4">
              <h4 className="text-sm font-extrabold text-[#a3e635] tracking-tight border-b border-[#a3e635]/10 pb-2">Registo da 1ª Compra</h4>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <LabelOS>Qtd/Emb ({unidadeCompra})</LabelOS>
                  <InputOS type="number" step="0.001" min="0.001" value={novoQtdPorEmb} onChange={(e: any) => setNovoQtdPorEmb(e.target.value)} placeholder={unidadeCompra === "kg" ? "Ex: 5" : unidadeCompra === "l" ? "Ex: 1" : "Ex: 1000"} />
                </div>
                <div className="space-y-2">
                  <LabelOS>Nº de Embalagens</LabelOS>
                  <InputOS type="number" step="1" min="1" value={novoNumEmb} onChange={(e: any) => setNovoNumEmb(e.target.value)} placeholder="Ex: 2" />
                </div>
              </div>
              <div className="space-y-2">
                <LabelOS>Valor pago por tudo (R$)</LabelOS>
                <InputOS type="number" step="0.01" min="0.01" value={novoValorTotal} onChange={(e: any) => setNovoValorTotal(e.target.value)} placeholder="Ex: 50.00" className="text-lg font-bold" />
              </div>
              {novoCustoPreview !== null && (() => {
                const custoNorm = normalizarCusto(novoCustoPreview, unidadeBaseCadastro);
                return (
                  <div className="bg-[#141414] border border-white/5 rounded-xl p-4">
                    <p className="text-[10px] font-bold text-[#a3e635] uppercase tracking-widest flex items-center gap-1 mb-2"><Scale className="h-3 w-3" /> Resumo do Custo Calculado</p>
                    <div className="flex justify-between items-end">
                      <div>
                        <p className="text-xs font-medium text-zinc-400">Total em Inventário</p>
                        <p className="text-sm font-bold text-white mt-0.5">{formatQtd(novoQtdTotalBase, unidadeBaseCadastro)}</p>
                      </div>
                      <div className="text-right">
                        <p className="text-xs font-medium text-zinc-400">Custo Base</p>
                        <p className="text-lg font-extrabold text-[#a3e635]">{formatBRL(custoNorm.valor)}<span className="text-xs text-[#a3e635]/70 font-bold">/{custoNorm.unidade}</span></p>
                      </div>
                    </div>
                  </div>
                );
              })()}
            </div>
          )}

          {!editId && (
            <div className="space-y-2">
              <LabelOS>Validade</LabelOS>
              <input type="date" value={novoValidade} onChange={(e) => setNovoValidade(e.target.value)}
                className="flex h-12 w-full rounded-2xl border border-white/10 bg-[#0a0a0a] px-4 py-2 text-sm font-bold text-zinc-400 focus:outline-none focus:border-[#a3e635] transition-all"
                style={{ colorScheme: "dark" }} />
              <p className="text-[10px] text-zinc-500 uppercase tracking-widest font-bold">Data de validade deste lote (opcional)</p>
            </div>
          )}

          <div className="space-y-4">
            <div className="flex items-center justify-between rounded-2xl border border-white/5 bg-black/20 p-4">
              <div>
                <p className="font-bold text-white text-sm">Controlar estoque</p>
                <p className="text-[10px] text-zinc-500 uppercase tracking-widest mt-1">Débita ao fechar comanda</p>
              </div>
              <SwitchOS checked={controlaEstoque} onCheckedChange={setControlaEstoque} />
            </div>
            {controlaEstoque && (
              <div className="space-y-2">
                <LabelOS>Alerta de Estoque mínimo ({editId ? "na unidade base do insumo" : unidadeCompra})</LabelOS>
                <InputOS type="number" min="0" step="0.001" value={estoqueMinimo} onChange={(e: any) => setEstoqueMinimo(e.target.value)} placeholder="0" />
                <p className="text-[10px] text-zinc-500 uppercase tracking-widest font-bold">O sistema avisa automaticamente se as quantidades descerem deste limite.</p>
              </div>
            )}
          </div>
        </div>
      </ModalOS>

      {/* ── Modal: Repor Estoque ──────────────────────────────────────────────── */}
      <ModalOS
        open={reposicaoOpen} onClose={() => setReposicaoOpen(false)}
        title="Reposição de Insumo" headerIcon={ShoppingCart}
        footer={
          <>
            <ButtonOS variant="ghost" onClick={() => setReposicaoOpen(false)}>Cancelar</ButtonOS>
            <ButtonOS onClick={() => reposicaoMutation.mutate()} disabled={reposicaoMutation.isPending || !repQtdPorEmb || !repValorTotal} className="sm:w-auto w-full">
              {reposicaoMutation.isPending ? "A Guardar..." : "Confirmar Compra"}
            </ButtonOS>
          </>
        }
      >
        {reposicaoInsumo && (
          <div className="space-y-6">
            <div className="bg-[#141414] border border-white/5 rounded-2xl p-4 flex justify-between items-center">
              <div>
                <p className="font-bold text-white text-lg">{reposicaoInsumo.nome}</p>
                <p className="text-[10px] text-zinc-500 uppercase tracking-widest font-bold mt-1">Estoque: <strong className="text-zinc-300">{formatQtd(reposicaoInsumo.estoque_atual, reposicaoInsumo.unidade_medida)}</strong></p>
              </div>
              <div className="text-right">
                <p className="text-[10px] text-[#a3e635] uppercase tracking-widest font-bold mb-1">Custo Atual</p>
                {(() => { const cn = normalizarCusto(reposicaoInsumo.custo_unitario_atual, reposicaoInsumo.unidade_medida); return <p className="font-extrabold text-[#a3e635]">{formatBRL(cn.valor)}/{cn.unidade}</p>; })()}
              </div>
            </div>

            <div className="space-y-2">
              <LabelOS>Formato da Compra Atual</LabelOS>
              <SelectOS value={repUnidadeCompra} onChange={setRepUnidadeCompra} options={repOpcoesUnidade.map(u => ({ value: u, label: labelUnidadeCompra(u) }))} />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <LabelOS>Tamanho / Capacidade ({repUnidadeCompra})</LabelOS>
                <InputOS type="number" step="0.001" min="0.001" value={repQtdPorEmb} onChange={(e: any) => setRepQtdPorEmb(e.target.value)} placeholder={repUnidadeCompra === "kg" ? "Ex: 5" : "Ex: 1"} />
              </div>
              <div className="space-y-2">
                <LabelOS>Quantidade Comprada</LabelOS>
                <InputOS type="number" step="1" min="1" value={repNumEmb} onChange={(e: any) => setRepNumEmb(e.target.value)} placeholder="Ex: 2" />
              </div>
            </div>

            <div className="space-y-2">
              <LabelOS>Valor pago por tudo (R$)</LabelOS>
              <InputOS type="number" step="0.01" min="0.01" value={repValorTotal} onChange={(e: any) => setRepValorTotal(e.target.value)} placeholder="Ex: 55.00" className="text-xl font-bold" />
            </div>

            <div className="p-5 rounded-2xl bg-black/20 border border-white/5 space-y-4">
              <h4 className="text-[10px] font-extrabold text-zinc-500 tracking-widest uppercase">Detalhes do Lote (Opcional)</h4>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <LabelOS>Data de Validade</LabelOS>
                  <input type="date" value={repValidade} onChange={(e) => setRepValidade(e.target.value)}
                    className="flex h-12 w-full rounded-2xl border border-white/10 bg-[#0a0a0a] px-4 py-2 text-sm font-bold text-zinc-400 focus:outline-none focus:border-[#a3e635] transition-all"
                    style={{ colorScheme: "dark" }} />
                </div>
                <div>
                  <LabelOS>Nº do Lote</LabelOS>
                  <InputOS value={repLote} onChange={(e: any) => setRepLote(e.target.value)} placeholder="Ex: L-2026" />
                </div>
              </div>
            </div>

            {repMediaPonderada !== null && (() => {
              const custoNorm = normalizarCusto(repMediaPonderada, reposicaoInsumo.unidade_medida);
              const custoAtualNorm = normalizarCusto(reposicaoInsumo.custo_unitario_atual, reposicaoInsumo.unidade_medida);
              const mudancaPreco = Math.abs(repMediaPonderada - reposicaoInsumo.custo_unitario_atual) > 0.0001;
              return (
                <div className="rounded-2xl border border-[#a3e635]/20 bg-[#a3e635]/5 p-5 space-y-4">
                  <div className="flex items-center gap-2 text-[#a3e635] font-extrabold tracking-tight"><Scale className="h-4 w-4" /> Média Ponderada</div>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <p className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest mb-1">Novo Custo Base</p>
                      <p className="font-extrabold text-white text-xl">{formatBRL(custoNorm.valor)}<span className="text-xs font-bold text-zinc-500">/{custoNorm.unidade}</span></p>
                    </div>
                    <div className="text-right">
                      <p className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest mb-1">Stock Projetado</p>
                      <p className="font-extrabold text-white text-xl">{formatQtd(reposicaoInsumo.estoque_atual + repQtdTotalBase, reposicaoInsumo.unidade_medida)}</p>
                    </div>
                  </div>
                  {mudancaPreco && (
                    <div className="flex items-start gap-2 bg-amber-500/10 border border-amber-500/20 rounded-xl p-3">
                      <AlertTriangle className="h-4 w-4 text-amber-500 shrink-0 mt-0.5" />
                      <p className="text-xs font-medium text-amber-100/90 leading-relaxed">
                        O custo médio mudará de <strong>{formatBRL(custoAtualNorm.valor)}</strong> para <strong>{formatBRL(custoNorm.valor)}</strong>. As Fichas Técnicas e Produtos vinculados serão atualizados automaticamente.
                      </p>
                    </div>
                  )}
                </div>
              );
            })()}
          </div>
        )}
      </ModalOS>

      {/* ── Modal: Confirmar Exclusão ─────────────────────────────────────────── */}
      <ModalOS
        open={!!excluirInsumo} onClose={() => setExcluirInsumo(null)}
        title="Excluir Insumo" headerIcon={Trash2}
        footer={
          <>
            <ButtonOS variant="ghost" onClick={() => setExcluirInsumo(null)}>Cancelar</ButtonOS>
            <ButtonOS variant="danger" onClick={() => excluirInsumo && excluirMutation.mutate(excluirInsumo.id)} disabled={excluirMutation.isPending} className="sm:w-auto w-full">
              {excluirMutation.isPending ? "A Excluir..." : "Excluir Permanentemente"}
            </ButtonOS>
          </>
        }
      >
        <div className="space-y-4">
          <p className="text-sm font-medium text-zinc-400 leading-relaxed">
            Tem a certeza que deseja excluir o insumo <strong className="text-white">{excluirInsumo?.nome}</strong>?
          </p>
          {excluirInsumo && (dependencias[excluirInsumo.id]?.length ?? 0) > 0 ? (
            <div className="p-4 bg-red-500/10 border border-red-500/20 rounded-xl flex items-start gap-3">
              <AlertTriangle className="h-5 w-5 text-red-500 shrink-0" />
              <p className="text-xs font-bold text-red-400 leading-relaxed">
                ⚠️ Bloqueado: Este insumo está vinculado a menus/preparos (ex: {dependencias[excluirInsumo.id].slice(0, 2).join(", ")}). Desvincule primeiro antes de conseguir eliminar o registo.
              </p>
            </div>
          ) : (
            <p className="text-[10px] font-bold text-red-400 uppercase tracking-widest">Esta ação é irreversível e o histórico associado será perdido.</p>
          )}
        </div>
      </ModalOS>
    </div>
  );
}
