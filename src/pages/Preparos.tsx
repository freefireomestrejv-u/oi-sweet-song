import { useState } from "react";
import { useAuth } from "@/hooks/useAuth";
import { Navigate, Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  ArrowLeft, Plus, Pencil, Trash2, ChevronDown, ChevronRight,
  FlaskConical, AlertCircle, Package, Play, AlertTriangle, X, Layers,
} from "lucide-react";
import { formatBRL } from "@/utils/format";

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

// ─── Helpers ──────────────────────────────────────────────────────────────────

function getUnidadesInput(unidadeBase: string): string[] {
  if (unidadeBase === "g")  return ["g", "kg"];
  if (unidadeBase === "ml") return ["ml", "l"];
  return [unidadeBase];
}

function converterParaBase(qtd: number, unidadeBase: string, unidadeUsada: string): number {
  if (unidadeBase === "g"  && unidadeUsada === "kg") return qtd * 1000;
  if (unidadeBase === "ml" && unidadeUsada === "l")  return qtd * 1000;
  return qtd;
}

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

// ─── Design System ────────────────────────────────────────────────────────────

const CardOS = ({ children, className = "", variant = "dark", onClick }: { children: React.ReactNode; className?: string; variant?: "dark" | "green" | "dashed"; onClick?: () => void }) => {
  const variants = { dark: "bg-[#141414] border border-white/5 text-white", green: "bg-[#a3e635] text-zinc-950", dashed: "bg-transparent border border-dashed border-white/20 text-white" };
  return <div onClick={onClick} className={`rounded-[2rem] p-6 flex flex-col relative overflow-hidden ${variants[variant]} ${className}`}>{children}</div>;
};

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

const BadgeOS = ({ children, variant = "default", className = "" }: { children: React.ReactNode; variant?: "default" | "success" | "warning" | "danger"; className?: string }) => {
  const variants = { default: "bg-white/10 text-zinc-300", success: "bg-[#a3e635]/20 text-[#a3e635]", warning: "bg-amber-400/10 text-amber-400", danger: "bg-red-500/20 text-red-400" };
  return <span className={`px-2.5 py-1 text-[10px] uppercase tracking-widest font-bold rounded-md ${variants[variant]} ${className}`}>{children}</span>;
};

const ModalOS = ({ open, onClose, title, children, footer, headerIcon: HeaderIcon }: { open: boolean; onClose: () => void; title: string; children: React.ReactNode; footer: React.ReactNode; headerIcon?: React.ElementType }) => {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-[#141414] border border-white/10 rounded-[2rem] w-full max-w-lg max-h-[90vh] overflow-hidden flex flex-col shadow-2xl">
        <div className="p-6 border-b border-white/5 flex items-center justify-between bg-black/20">
          <div className="flex items-center gap-3">
            {HeaderIcon && <HeaderIcon className="h-5 w-5 text-[#a3e635]" />}
            <h2 className="text-xl font-extrabold text-white tracking-tight">{title}</h2>
          </div>
          <button onClick={onClose} className="p-2 text-zinc-500 hover:text-white transition-colors rounded-full hover:bg-white/5 shrink-0"><X className="h-5 w-5" /></button>
        </div>
        <div className="p-6 space-y-6 overflow-y-auto">{children}</div>
        <div className="p-6 border-t border-white/5 bg-black/20 flex flex-col sm:flex-row justify-end gap-3">{footer}</div>
      </div>
    </div>
  );
};

const SelectOS = ({ value, onChange, options, placeholder, className = "" }: { value: string; onChange: (v: string) => void; options: { value: string; label: string }[]; placeholder: string; className?: string }) => {
  const [open, setOpen] = useState(false);
  const selected = options.find(o => o.value === value);
  return (
    <div className={`relative ${className}`}>
      <button
        type="button"
        onClick={() => setOpen(!open)}
        className={`flex h-12 w-full items-center justify-between rounded-2xl border border-white/10 bg-[#0a0a0a] px-4 py-2 text-sm font-bold transition-all cursor-pointer ${value ? "text-white" : "text-zinc-500"} focus:outline-none focus:border-[#a3e635]`}
      >
        <span className="truncate">{selected?.label ?? placeholder}</span>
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

// ─── Main Component ───────────────────────────────────────────────────────────

export default function Preparos() {
  const { usuario, loading } = useAuth();
  const queryClient = useQueryClient();

  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [isEditingRecipe, setIsEditingRecipe] = useState(false);

  const [nome, setNome] = useState("");
  const [rendimento, setRendimento] = useState("");
  const [unidade, setUnidade] = useState("unidade");
  const [qtdProducaoInicial, setQtdProducaoInicial] = useState("");

  const [itens, setItens] = useState<PreparoItem[]>([]);
  const [insumoSel, setInsumoSel] = useState("");
  const [qtdUsada, setQtdUsada] = useState("");
  const [unidadeInput, setUnidadeInput] = useState("");

  const [produzirOpen, setProduzirOpen] = useState(false);
  const [produzirPreparoId, setProduzirPreparoId] = useState<string | null>(null);
  const [produzirPreparo, setProduzirPreparo] = useState<Preparo | null>(null);
  const [qtdProduzir, setQtdProduzir] = useState("");
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // ── Queries ──────────────────────────────────────────────────────────────────

  const { data: preparos = [], isLoading } = useQuery({
    queryKey: ["preparos", usuario?.estabelecimento_id],
    enabled: !!usuario,
    queryFn: async () => {
      const { data, error } = await supabase.from("preparos").select("*").eq("estabelecimento_id", usuario!.estabelecimento_id).order("nome");
      if (error) throw error;
      return data as Preparo[];
    },
  });

  const { data: insumos = [] } = useQuery({
    queryKey: ["insumos", usuario?.estabelecimento_id],
    enabled: !!usuario,
    queryFn: async () => {
      const { data, error } = await supabase.from("insumos").select("id, nome, unidade_medida, custo_unitario_atual, estoque_atual, controla_estoque").eq("estabelecimento_id", usuario!.estabelecimento_id).order("nome");
      if (error) throw error;
      return data as Insumo[];
    },
  });

  const loadItens = async (preparoId: string): Promise<PreparoItem[]> => {
    const { data, error } = await supabase.from("preparo_itens").select("id, insumo_id, quantidade_usada, insumos(id, nome, unidade_medida, custo_unitario_atual, estoque_atual, controla_estoque)").eq("preparo_id", preparoId);
    if (error) throw error;
    return (data ?? []).map((d: any) => ({ id: d.id, insumo_id: d.insumo_id, quantidade_usada: d.quantidade_usada, insumo: d.insumos }));
  };

  // ── Mutations ─────────────────────────────────────────────────────────────────

  const saveMutation = useMutation({
    mutationFn: async () => {
      const rend = parseFloat(rendimento);
      const qtdInicial = parseFloat(qtdProducaoInicial);
      if (!nome.trim()) throw new Error("Informe o nome do preparo");
      if (!rend || rend <= 0) throw new Error("Rendimento base deve ser maior que zero");
      if (itens.length === 0) throw new Error("Adicione pelo menos um insumo");
      if (!editId && (!qtdInicial || qtdInicial <= 0)) throw new Error("Informe a quantidade a produzir");

      if (editId && isEditingRecipe) {
        const { error } = await supabase.from("preparos").update({ nome: nome.trim(), rendimento_total: rend, unidade_medida: unidade }).eq("id", editId);
        if (error) throw error;
        await supabase.from("preparo_itens").delete().eq("preparo_id", editId);
        const { error: errItems } = await supabase.from("preparo_itens").insert(itens.map(it => ({ preparo_id: editId, insumo_id: it.insumo_id, quantidade_usada: it.quantidade_usada })));
        if (errItems) throw errItems;
      } else {
        const { data: preparo, error: errPrep } = await supabase.from("preparos").insert({ estabelecimento_id: usuario!.estabelecimento_id, nome: nome.trim(), rendimento_total: rend, unidade_medida: unidade }).select().single();
        if (errPrep) throw errPrep;
        const { error: errItems } = await supabase.from("preparo_itens").insert(itens.map(it => ({ preparo_id: preparo.id, insumo_id: it.insumo_id, quantidade_usada: it.quantidade_usada })));
        if (errItems) throw errItems;
        const { error: errProd } = await supabase.rpc("executar_producao_preparo", { p_preparo_id: preparo.id, p_quantidade: qtdInicial, p_usuario_id: usuario!.id } as any);
        if (errProd) {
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

  const produzirMaisMutation = useMutation({
    mutationFn: async ({ preparoId, quantidade, usuarioId }: { preparoId: string; quantidade: number; usuarioId: string }) => {
      const { error } = await supabase.rpc("executar_producao_preparo", { p_preparo_id: preparoId, p_quantidade: quantidade, p_usuario_id: usuarioId } as any);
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

  // ── Handlers ──────────────────────────────────────────────────────────────────

  const resetForm = () => {
    setDialogOpen(false); setEditId(null); setIsEditingRecipe(false);
    setNome(""); setRendimento(""); setUnidade("unidade"); setQtdProducaoInicial("");
    setItens([]); setInsumoSel(""); setQtdUsada(""); setUnidadeInput("");
  };

  const openCreate = () => { resetForm(); setDialogOpen(true); };

  const openEditRecipe = async (prep: Preparo) => {
    setEditId(prep.id); setIsEditingRecipe(true); setNome(prep.nome);
    setRendimento(String(prep.rendimento_total)); setUnidade(prep.unidade_medida);
    setQtdProducaoInicial(""); setInsumoSel(""); setQtdUsada("");
    const loaded = await loadItens(prep.id);
    setItens(loaded);
    setDialogOpen(true);
  };

  const openProduzirMais = (prep: Preparo) => {
    setProduzirPreparoId(prep.id); setProduzirPreparo(prep); setQtdProduzir(""); setProduzirOpen(true);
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
    setInsumoSel(""); setQtdUsada(""); setUnidadeInput("");
  };

  const removeItem = (insumo_id: string) => setItens(prev => prev.filter(i => i.insumo_id !== insumo_id));

  const updateItemQtd = (insumo_id: string, val: string) => {
    const v = parseFloat(val);
    setItens(prev => prev.map(i => i.insumo_id === insumo_id ? { ...i, quantidade_usada: isNaN(v) ? 0 : v } : i));
  };

  // ── Guards ────────────────────────────────────────────────────────────────────

  if (loading) return <div className="min-h-screen bg-[#0a0a0a] flex items-center justify-center text-zinc-500 font-bold uppercase tracking-widest">A Carregar...</div>;
  if (!usuario) return <Navigate to="/login" replace />;
  if (usuario.tipo !== "admin") return <Navigate to="/" replace />;

  // ── Derived ───────────────────────────────────────────────────────────────────

  const custoTotalForm = itens.reduce((acc, it) => {
    const ins = insumos.find(i => i.id === it.insumo_id) ?? it.insumo;
    return acc + (ins?.custo_unitario_atual ?? 0) * it.quantidade_usada;
  }, 0);
  const rendNum = parseFloat(rendimento) || 0;
  const custoUnitForm = rendNum > 0 ? custoTotalForm / rendNum : 0;
  const selectedInsumo = insumos.find(i => i.id === insumoSel);
  const qtdProdNum = parseFloat(qtdProduzir) || 0;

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
          <h1 className="text-xl font-bold text-white tracking-tight">Fichas Técnicas & Preparos</h1>
          <p className="text-[10px] font-medium text-zinc-500 uppercase tracking-widest mt-0.5">Criação e Gestão de Subprodutos</p>
        </div>
        {insumos.length > 0 && (
          <ButtonOS size="sm" onClick={openCreate} className="gap-2 shrink-0">
            <Plus className="h-4 w-4" /> Novo Preparo
          </ButtonOS>
        )}
      </header>

      <main className="max-w-4xl mx-auto p-6 space-y-6">

        {/* Empty state: sem insumos */}
        {insumos.length === 0 && (
          <CardOS variant="dashed" className="py-20 flex flex-col items-center gap-3 text-center bg-[#141414]/30 border-white/10">
            <div className="w-16 h-16 bg-white/5 rounded-full flex items-center justify-center mb-2">
              <AlertCircle className="h-8 w-8 text-zinc-500" />
            </div>
            <p className="text-lg font-extrabold text-white tracking-tight">Nenhum Insumo Cadastrado</p>
            <p className="text-sm font-medium text-zinc-400 max-w-sm leading-relaxed mb-4">Para criar preparos e receitas, precisa de ter pelo menos um insumo no sistema.</p>
            <Link to="/configuracoes"><ButtonOS variant="outline">Ir para Configurações → Insumos</ButtonOS></Link>
          </CardOS>
        )}

        {/* Lista de preparos */}
        {insumos.length > 0 && (
          <CardOS className="p-0 overflow-hidden flex flex-col border-zinc-800 bg-[#141414]/80">
            <div className="p-5 border-b border-white/5 flex justify-between items-center bg-[#141414]">
              <div>
                <h3 className="text-white font-extrabold tracking-tight flex items-center gap-2">
                  <FlaskConical className="h-5 w-5 text-[#a3e635]" /> Preparos Cadastrados
                </h3>
                <p className="text-[10px] text-zinc-500 uppercase tracking-widest font-bold mt-1">({preparos.length} itens)</p>
              </div>
            </div>

            <div className="p-4 space-y-3">
              {isLoading ? (
                <div className="py-12 flex justify-center"><p className="text-zinc-500 font-bold uppercase tracking-widest text-xs animate-pulse">A Carregar Receitas...</p></div>
              ) : preparos.length === 0 ? (
                <div className="text-center py-12 px-4 space-y-4">
                  <div className="w-16 h-16 bg-white/5 rounded-full flex items-center justify-center mx-auto"><Layers className="h-8 w-8 text-zinc-600" /></div>
                  <div>
                    <p className="text-base font-extrabold text-white">Nenhum Preparo</p>
                    <p className="text-xs font-medium text-zinc-500 mt-2 max-w-sm mx-auto leading-relaxed">Transforme os seus insumos em preparos (ex: Massa, Molhos) para agilizar o controle de estoque e custo.</p>
                  </div>
                </div>
              ) : (
                preparos.map((prep) => {
                  const expanded = expandedId === prep.id;
                  const estoqueAtual = Number(prep.estoque_atual ?? 0);
                  const estoqueAlerta = estoqueAtual < prep.rendimento_total * 0.5;

                  return (
                    <div key={prep.id} className={`rounded-2xl border transition-colors ${expanded ? "bg-[#1a1a1a] border-white/10" : "bg-black/20 border-white/5 hover:border-white/10"}`}>
                      <div className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 cursor-pointer" onClick={() => setExpandedId(expanded ? null : prep.id)}>
                        <div className="flex items-center gap-4 flex-1 min-w-0">
                          <div className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 border ${expanded ? "bg-[#a3e635]/10 text-[#a3e635] border-[#a3e635]/20" : "bg-white/5 text-zinc-400 border-white/5"}`}>
                            <FlaskConical className="h-5 w-5" />
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-base font-bold text-white truncate">{prep.nome}</p>
                            <div className="flex items-center gap-2 mt-1 flex-wrap">
                              <span className="text-[10px] font-bold uppercase tracking-widest text-zinc-500">
                                Stock: <strong className={estoqueAlerta ? "text-red-400" : "text-white"}>{formatQtdDisplay(estoqueAtual, prep.unidade_medida)}</strong>
                              </span>
                              {estoqueAlerta && <BadgeOS variant="danger" className="text-[8px] px-1.5 py-0">BAIXO</BadgeOS>}
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center gap-3 shrink-0 pl-14 sm:pl-0">
                          <span className="text-xs font-extrabold text-[#a3e635] bg-[#a3e635]/10 px-3 py-1.5 rounded-lg">
                             R$ {Number(prep.custo_unitario_calculado).toFixed(2)} / {prep.unidade_medida}
                          </span>
                          <div className="w-8 h-8 rounded-full flex items-center justify-center bg-white/5 text-zinc-400">
                            {expanded ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
                          </div>
                        </div>
                      </div>

                      {expanded && (
                        <div className="px-4 pb-4 pt-2">
                          <div className="border-t border-white/5 pt-4">
                            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-sm mb-5">
                              {[
                                { label: "Unidade Base", value: prep.unidade_medida, color: "" },
                                { label: "Rend. Base", value: formatQtdDisplay(prep.rendimento_total, prep.unidade_medida), color: "" },
                                { label: "Stock Atual", value: formatQtdDisplay(estoqueAtual, prep.unidade_medida), color: estoqueAlerta ? "text-red-400" : "text-white" },
                                { label: "Custo/Un", value: `R$ ${Number(prep.custo_unitario_calculado).toFixed(4)}`, color: "text-[#a3e635]", labelColor: "text-[#a3e635]" },
                              ].map(({ label, value, color, labelColor }) => (
                                <div key={label} className="bg-[#141414] p-3 rounded-xl border border-white/5">
                                  <span className={`block text-[10px] font-bold uppercase tracking-widest mb-1 ${(labelColor as string) || "text-zinc-500"}`}>{label}</span>
                                  <span className={`font-bold ${color || "text-white"}`}>{value}</span>
                                </div>
                              ))}
                            </div>
                            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-2 sm:gap-3">
                              <ButtonOS size="sm" onClick={() => openProduzirMais(prep)} className="gap-2 w-full sm:w-auto">
                                <Play className="h-4 w-4" /> Nova Produção
                              </ButtonOS>
                              <ButtonOS size="sm" variant="outline" onClick={() => openEditRecipe(prep)} className="gap-2 border-white/10 text-white w-full sm:w-auto">
                                <Pencil className="h-4 w-4 text-zinc-400" /> Editar Receita
                              </ButtonOS>
                              <ButtonOS size="sm" variant="outline" className="gap-2 border-red-500/20 text-red-400 hover:bg-red-500/10 w-full sm:w-auto"
                                onClick={() => setConfirmDeleteId(prep.id)}
                                disabled={deleteMutation.isPending}
                              >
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
          </CardOS>
        )}
      </main>

      {/* ── Modal: Criar / Editar Receita ─────────────────────────────────────── */}
      <ModalOS
        open={dialogOpen}
        onClose={resetForm}
        title={isEditingRecipe ? "Editar Ficha Técnica" : "Nova Ficha Técnica"}
        headerIcon={FlaskConical}
        footer={
          <>
            <ButtonOS variant="ghost" onClick={resetForm}>Cancelar</ButtonOS>
            <ButtonOS onClick={() => saveMutation.mutate()} disabled={saveMutation.isPending} className="sm:w-auto w-full">
              {saveMutation.isPending ? "A Guardar..." : isEditingRecipe ? "Guardar Alterações" : "Criar & Produzir"}
            </ButtonOS>
          </>
        }
      >
        {isEditingRecipe && (
          <div className="flex items-start gap-3 bg-amber-500/10 border border-amber-500/20 rounded-xl p-4">
            <AlertTriangle className="h-5 w-5 text-amber-500 shrink-0" />
            <p className="text-xs font-medium text-amber-100/80 leading-relaxed">As alterações na receita afetarão <strong>apenas as produções futuras</strong>. O stock atual não será recalculado.</p>
          </div>
        )}

        <div className="space-y-6">
          <div className="space-y-2">
            <LabelOS>Nome do Preparo</LabelOS>
            <InputOS value={nome} onChange={(e: any) => setNome(e.target.value)} placeholder="Ex: Base para Pizzas" maxLength={120} />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <LabelOS>Unidade Base</LabelOS>
              <SelectOS value={unidade} onChange={setUnidade} options={UNIDADES.map(u => ({ value: u, label: u.toUpperCase() }))} placeholder="Selecione" />
            </div>
            <div className="space-y-2">
              <LabelOS>Rendimento (Por Lote)</LabelOS>
              <InputOS type="number" step="0.001" min="0.001" value={rendimento} onChange={(e: any) => setRendimento(e.target.value)} placeholder="Ex: 5" />
            </div>
          </div>

          {!isEditingRecipe && (
            <div className="p-5 rounded-2xl bg-[#a3e635]/5 border border-[#a3e635]/20 space-y-4">
              <div>
                <LabelOS className="text-[#a3e635]">Estoque Inicial Produzido ({unidade})</LabelOS>
                <p className="text-[10px] font-medium text-zinc-400 leading-relaxed mb-3">Para iniciar, informe quanto produziu agora. Os insumos serão deduzidos do inventário automaticamente.</p>
                <InputOS type="number" step="0.001" min="0.001" value={qtdProducaoInicial} onChange={(e: any) => setQtdProducaoInicial(e.target.value)} placeholder="Ex: 10" className="text-lg font-bold" />
              </div>
              {itens.length > 0 && rendNum > 0 && qtdProducaoInicial && (
                <div className="pt-3 border-t border-white/5">
                  <p className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest mb-2">Insumos que serão deduzidos:</p>
                  <div className="space-y-1.5">
                    {itens.map(it => {
                      const ins = insumos.find(i => i.id === it.insumo_id) ?? it.insumo;
                      const fator = (parseFloat(qtdProducaoInicial) || 0) / rendNum;
                      const qtdNec = it.quantidade_usada * fator;
                      const semEstoque = ins?.controla_estoque && (ins?.estoque_atual ?? 0) < qtdNec;
                      return (
                        <div key={it.insumo_id} className="flex justify-between items-center text-xs">
                          <span className={semEstoque ? "text-red-400 font-medium" : "text-zinc-300"}>{ins?.nome ?? "?"}</span>
                          <span className={`font-bold ${semEstoque ? "text-red-400" : "text-white"}`}>
                            -{ins ? formatQtdDisplay(qtdNec, ins.unidade_medida) : qtdNec.toFixed(3)}{semEstoque && " (Sem Stock)"}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Composição */}
          <div className="space-y-4 pt-2">
            <h4 className="text-sm font-extrabold text-white tracking-tight border-b border-white/5 pb-2">Composição da Receita</h4>
            <div className="bg-[#141414] p-4 rounded-2xl border border-white/5 space-y-4">
              <div className="space-y-2">
                <LabelOS>Ingrediente</LabelOS>
                <SelectOS
                  value={insumoSel}
                  onChange={(v) => { setInsumoSel(v); setUnidadeInput(""); }}
                  placeholder="Procurar insumo..."
                  options={insumos.filter(i => !itens.some(it => it.insumo_id === i.id)).map(i => ({ value: i.id, label: `${i.nome} (${formatBRL(i.custo_unitario_atual)}/${i.unidade_medida})` }))}
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-2">
                  <LabelOS>Qtd. na Receita</LabelOS>
                  <InputOS type="number" step="0.001" min="0.001" value={qtdUsada} onChange={(e: any) => setQtdUsada(e.target.value)} placeholder="0" />
                </div>
                {selectedInsumo && (() => {
                  const opts = getUnidadesInput(selectedInsumo.unidade_medida);
                  const currentUnit = unidadeInput || opts[0];
                  if (opts.length === 1) return (
                    <div className="space-y-2"><LabelOS>Medida</LabelOS><div className="flex h-12 items-center rounded-2xl border border-white/5 bg-black/20 px-4 text-sm font-bold text-zinc-500 uppercase">{opts[0]}</div></div>
                  );
                  return (
                    <div className="space-y-2"><LabelOS>Medida</LabelOS><SelectOS value={currentUnit} onChange={setUnidadeInput} options={opts.map(o => ({ value: o, label: o.toUpperCase() }))} placeholder="" /></div>
                  );
                })()}
              </div>
              <ButtonOS type="button" onClick={addItem} disabled={!insumoSel || !qtdUsada} className="w-full gap-2">
                <Plus className="h-5 w-5" /> Adicionar Ingrediente
              </ButtonOS>
            </div>

            {itens.length > 0 && (
              <div className="space-y-2">
                {itens.map((it) => {
                  const ins = insumos.find(i => i.id === it.insumo_id) ?? it.insumo;
                  const custoP = (ins?.custo_unitario_atual ?? 0) * it.quantidade_usada;
                  return (
                    <div key={it.insumo_id} className="flex items-center gap-3 bg-black/20 border border-white/5 p-3 rounded-xl">
                      <div className="flex-1 min-w-0">
                        <p className="font-bold text-white text-sm truncate">{ins?.nome ?? "—"}</p>
                        <p className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest">
                          {formatQtdDisplay(it.quantidade_usada, ins?.unidade_medida ?? "un")} · {formatBRL(custoP)}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <InputOS type="number" step="0.001" min="0.001" value={String(it.quantidade_usada)} onChange={(e: any) => updateItemQtd(it.insumo_id, e.target.value)} className="w-20 h-10 text-center px-1" />
                        <span className="text-[10px] font-bold text-zinc-600 uppercase w-6">{ins?.unidade_medida}</span>
                        <button type="button" onClick={() => removeItem(it.insumo_id)} className="w-8 h-8 flex items-center justify-center rounded-full text-red-400 hover:bg-red-500/20 transition-colors shrink-0"><Trash2 className="h-4 w-4" /></button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {itens.length > 0 && (
              <div className="bg-[#141414] border border-white/5 rounded-2xl p-5 space-y-3">
                <div className="flex justify-between items-center text-sm">
                  <span className="text-zinc-400 font-medium">Custo Total do Lote</span>
                  <span className="font-bold text-white">{formatBRL(custoTotalForm)}</span>
                </div>
                <div className="h-px w-full bg-white/5" />
                <div className="flex justify-between items-center">
                  <span className="text-[10px] font-bold uppercase tracking-widest text-[#a3e635]">Custo Unitário (por {unidade || "un"})</span>
                  <span className="text-xl font-extrabold text-[#a3e635]">{rendNum > 0 ? formatBRL(custoUnitForm) : "—"}</span>
                </div>
              </div>
            )}
          </div>
        </div>
      </ModalOS>

      {/* ── Modal: Produzir Mais ──────────────────────────────────────────────── */}
      <ModalOS
        open={produzirOpen}
        onClose={() => { setProduzirOpen(false); setQtdProduzir(""); }}
        title={`Produzir: ${produzirPreparo?.nome}`}
        headerIcon={Play}
        footer={
          <>
            <ButtonOS variant="ghost" onClick={() => { setProduzirOpen(false); setQtdProduzir(""); }}>Cancelar</ButtonOS>
            <ButtonOS
              onClick={() => {
                if (!qtdProdNum || qtdProdNum <= 0) { toast.error("Informe uma quantidade válida"); return; }
                produzirMaisMutation.mutate({ preparoId: produzirPreparoId!, quantidade: qtdProdNum, usuarioId: usuario!.id });
              }}
              disabled={produzirMaisMutation.isPending || !qtdProduzir}
              className="sm:w-auto w-full"
            >
              {produzirMaisMutation.isPending ? "A Processar..." : "Registar Produção"}
            </ButtonOS>
          </>
        }
      >
        {produzirPreparo && (
          <div className="space-y-6">
            <div className="grid grid-cols-2 gap-4">
              {[
                { label: "Rend. Receita", value: formatQtdDisplay(produzirPreparo.rendimento_total, produzirPreparo.unidade_medida) },
                { label: "Stock Atual", value: formatQtdDisplay(Number(produzirPreparo.estoque_atual), produzirPreparo.unidade_medida) },
              ].map(({ label, value }) => (
                <div key={label} className="bg-[#141414] border border-white/5 rounded-2xl p-4">
                  <span className="block text-[10px] font-bold text-zinc-500 uppercase tracking-widest mb-1">{label}</span>
                  <span className="font-extrabold text-white text-lg">{value}</span>
                </div>
              ))}
            </div>
            <div className="space-y-3">
              <LabelOS>Quanto produziu agora? ({produzirPreparo.unidade_medida})</LabelOS>
              <InputOS type="number" step="0.001" min="0.001" value={qtdProduzir} onChange={(e: any) => setQtdProduzir(e.target.value)} placeholder={`Ex: ${produzirPreparo.rendimento_total}`} className="text-2xl h-16 font-extrabold" autoFocus />
            </div>
            {qtdProdNum > 0 && produzirPreparo.rendimento_total > 0 && (
              <div className="border border-white/10 bg-black/20 rounded-2xl p-5">
                <h4 className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest mb-4">Ingredientes que serão consumidos</h4>
                <div className="space-y-3">
                  <InsumoPreview preparoId={produzirPreparoId!} qtdProduzir={qtdProdNum} rendimentoBase={produzirPreparo.rendimento_total} insumos={insumos} />
                </div>
              </div>
            )}
          </div>
        )}
      </ModalOS>
      {/* Modal de confirmação de exclusão */}
      <ModalOS
        open={!!confirmDeleteId}
        onClose={() => setConfirmDeleteId(null)}
        title="Excluir Preparo"
        headerIcon={AlertTriangle}
        footer={
          <>
            <ButtonOS variant="ghost" onClick={() => setConfirmDeleteId(null)}>Cancelar</ButtonOS>
            <ButtonOS
              variant="danger"
              onClick={() => {
                if (confirmDeleteId) deleteMutation.mutate(confirmDeleteId);
                setConfirmDeleteId(null);
              }}
              disabled={deleteMutation.isPending}
            >
              Excluir Permanentemente
            </ButtonOS>
          </>
        }
      >
        <p className="text-sm font-medium text-zinc-400 leading-relaxed">
          Tem certeza que deseja excluir este preparo? Esta ação é <strong className="text-red-400">irreversível</strong> e removerá toda a receita e o estoque associado.
        </p>
      </ModalOS>
    </div>
  );
}

// ─── Sub-component: Preview de insumos ───────────────────────────────────────

function InsumoPreview({ preparoId, qtdProduzir, rendimentoBase, insumos }: { preparoId: string; qtdProduzir: number; rendimentoBase: number; insumos: Insumo[] }) {
  const fator = qtdProduzir / rendimentoBase;

  const { data: items = [], isLoading } = useQuery({
    queryKey: ["preparo-itens-preview", preparoId],
    queryFn: async () => {
      const { data, error } = await supabase.from("preparo_itens").select("insumo_id, quantidade_usada").eq("preparo_id", preparoId);
      if (error) throw error;
      return data;
    },
  });

  if (isLoading) return <p className="text-xs font-bold text-zinc-600 uppercase tracking-widest animate-pulse">A calcular...</p>;
  if (!items.length) return <p className="text-xs font-medium text-zinc-500">Sem insumos registados nesta receita.</p>;

  return (
    <>
      {items.map((it: any) => {
        const ins = insumos.find(i => i.id === it.insumo_id);
        const qtdNec = it.quantidade_usada * fator;
        const semEstoque = ins?.controla_estoque && (ins?.estoque_atual ?? 0) < qtdNec;
        return (
          <div key={it.insumo_id} className="flex justify-between items-center text-sm border-b border-white/5 pb-2 last:border-0 last:pb-0">
            <span className={semEstoque ? "text-red-400 font-bold" : "text-zinc-300 font-medium"}>{ins?.nome ?? "Desconhecido"}</span>
            <div className="text-right">
              <span className={`font-extrabold ${semEstoque ? "text-red-400" : "text-white"}`}>
                {ins ? formatQtdDisplay(qtdNec, ins.unidade_medida) : `${qtdNec.toFixed(3)}`}
              </span>
              {semEstoque && ins && <p className="text-[10px] font-bold text-red-500/70 uppercase tracking-widest mt-0.5">Disp: {formatQtdDisplay(ins.estoque_atual, ins.unidade_medida)}</p>}
            </div>
          </div>
        );
      })}
    </>
  );
}
