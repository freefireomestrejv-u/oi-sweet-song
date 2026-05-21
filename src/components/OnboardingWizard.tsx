import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { CurrencyInput } from "@/components/ui/currency-input";
import { useTheme } from "next-themes";
import {
  Store, CreditCard, Tag, Calculator, Package, Rocket, PartyPopper,
  ChevronLeft, ChevronRight, Plus, X, Loader2, ImagePlus, ListOrdered,
  User, Grid3X3, DollarSign, ClipboardList, Beaker, ArrowRight, ChefHat,
  Sun, Moon,
} from "lucide-react";
import { Progress } from "@/components/ui/progress";

// ── Types ──
type CostMode = "manual" | "ingredients" | null;
type SubStep5B = "insumos" | "preparos" | "produtos";

interface CreatedCategoria { id: string; nome: string }
interface CreatedProduto { id: string; nome: string; preco: number }
interface CreatedInsumo { id: string; nome: string; unidade: string; custo: number }
interface CreatedPreparo { id: string; nome: string; rendimento: number }

interface OnboardingWizardProps {
  estabelecimentoId: string;
  onComplete: () => void;
  initialStep?: number;
}

const TOTAL_STEPS = 8;

export default function OnboardingWizard({ estabelecimentoId, onComplete, initialStep = 1 }: OnboardingWizardProps) {
  const { usuario } = useAuth();
  const { theme, setTheme, resolvedTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  const [step, setStep] = useState(initialStep);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  // Step 1 — Estabelecimento
  const [nomeEstab, setNomeEstab] = useState("");
  const [logoUrl, setLogoUrl] = useState<string | null>(null);
  const [totalMesas, setTotalMesas] = useState("");
  const [estiloComanda, setEstiloComanda] = useState("numero_sequencial");

  // Step 2 — Financeiro
  const [regimeTrib, setRegimeTrib] = useState<"simples" | "presumido" | "nenhum">("nenhum");
  const [valorDas, setValorDas] = useState(0);
  const [percImposto, setPercImposto] = useState("");
  const [taxaCredito, setTaxaCredito] = useState("");
  const [taxaDebito, setTaxaDebito] = useState("");
  const [diaFechamento, setDiaFechamento] = useState("1");

  // Step 3 — Categorias
  const [catNome, setCatNome] = useState("");
  const [categorias, setCategorias] = useState<CreatedCategoria[]>([]);

  // Step 4 — Controle de custos
  const [costMode, setCostMode] = useState<CostMode>(null);

  // Step 5A — Produtos (manual)
  const [prodNome, setProdNome] = useState("");
  const [prodCategoria, setProdCategoria] = useState("");
  const [prodPrecoVenda, setProdPrecoVenda] = useState(0);
  const [prodCusto, setProdCusto] = useState(0);
  const [produtos, setProdutos] = useState<CreatedProduto[]>([]);

  // Step 5B — Ingredients path
  const [sub5B, setSub5B] = useState<SubStep5B>("insumos");
  const [insumoNome, setInsumoNome] = useState("");
  const [insumoUnidade, setInsumoUnidade] = useState("kg");
  const [insumoCusto, setInsumoCusto] = useState(0);
  const [insumos, setInsumos] = useState<CreatedInsumo[]>([]);
  // preparos
  const [preparoNome, setPreparoNome] = useState("");
  const [preparoRendimento, setPreparoRendimento] = useState("");
  const [preparoInsumos, setPreparoInsumos] = useState<{ insumo_id: string; nome: string; qtd: string }[]>([]);
  const [preparos, setPreparos] = useState<CreatedPreparo[]>([]);
  // produtos (ingredients)
  const [prodBNome, setProdBNome] = useState("");
  const [prodBCategoria, setProdBCategoria] = useState("");
  const [prodBPreco, setProdBPreco] = useState(0);
  const [prodBComposicao, setProdBComposicao] = useState<{ tipo: "insumo" | "preparo"; id: string; nome: string; qtd: string }[]>([]);
  const [produtosB, setProdutosB] = useState<CreatedProduto[]>([]);

  // Step 6 — KDS
  const [usaKds, setUsaKds] = useState<boolean | null>(null);

  // Step 7 — Caixa
  const [valorCaixa, setValorCaixa] = useState(0);

  // Summary
  const [summary, setSummary] = useState({ categorias: 0, produtos: 0, caixaAberto: false });

  const progressPercent = ((step - 1) / (TOTAL_STEPS - 1)) * 100;

  const saveStep = useCallback(async (s: number) => {
    await supabase
      .from("estabelecimentos")
      .update({ onboarding_step: s } as any)
      .eq("id", estabelecimentoId);
  }, [estabelecimentoId]);

  const goNext = async (nextStep: number) => {
    await saveStep(nextStep);
    setStep(nextStep);
  };

  const goBack = () => setStep(s => Math.max(1, s - 1));

  // ── Step handlers ──
  const handleStep1 = async () => {
    if (!nomeEstab.trim()) { toast.error("Informe o nome do estabelecimento"); return; }
    if (estiloComanda === "numero_mesa" && (parseInt(totalMesas) || 0) < 1) { toast.error("Informe o número de mesas"); return; }
    setSaving(true);
    const mesas = estiloComanda === "numero_mesa" ? (parseInt(totalMesas) || 0) : 0;
    const { error } = await supabase
      .from("estabelecimentos")
      .update({
        nome: nomeEstab.trim(),
        total_mesas: mesas,
        estilo_comanda: estiloComanda,
      } as any)
      .eq("id", estabelecimentoId);
    setSaving(false);
    if (error) { toast.error(error.message); return; }
    await goNext(2);
  };

  const handleStep2 = async () => {
    setSaving(true);
    const tipo_imposto = regimeTrib === "simples" ? "fixo" : regimeTrib === "presumido" ? "percentual" : null;
    const valor_das = regimeTrib === "simples" ? valorDas : null;
    const percentual_imposto = regimeTrib === "presumido" ? parseFloat(percImposto.replace(",", ".")) || 0 : null;
    const taxa_credito = parseFloat(taxaCredito.replace(",", ".")) || 0;
    const taxa_debito = parseFloat(taxaDebito.replace(",", ".")) || 0;
    const dia = parseInt(diaFechamento) || 1;

    const { data: existing } = await supabase
      .from("configuracoes_financeiras")
      .select("id")
      .eq("estabelecimento_id", estabelecimentoId)
      .maybeSingle();

    const payload: any = {
      estabelecimento_id: estabelecimentoId,
      tipo_imposto,
      valor_das,
      percentual_imposto,
      taxa_credito_percentual: taxa_credito,
      taxa_debito_percentual: taxa_debito,
      dia_fechamento: dia,
    };

    if (existing) {
      await supabase.from("configuracoes_financeiras").update(payload).eq("id", (existing as any).id);
    } else {
      await supabase.from("configuracoes_financeiras").insert(payload);
    }
    setSaving(false);
    await goNext(3);
  };

  const handleAddCategoria = async () => {
    if (!catNome.trim()) { toast.error("Informe o nome"); return; }
    setSaving(true);
    const { data, error } = await supabase
      .from("categorias")
      .insert({ nome: catNome.trim(), estabelecimento_id: estabelecimentoId })
      .select("id")
      .single();
    setSaving(false);
    if (error) { toast.error(error.message); return; }
    setCategorias(prev => [...prev, { id: data.id, nome: catNome.trim() }]);
    setCatNome("");
    toast.success("Categoria adicionada!");
  };

  const handleAddProdutoManual = async () => {
    if (!prodNome.trim()) { toast.error("Informe o nome"); return; }
    if (prodPrecoVenda <= 0) { toast.error("Informe o preço de venda"); return; }
    if (!prodCategoria) { toast.error("Selecione uma categoria"); return; }
    setSaving(true);
    const { data, error } = await supabase
      .from("produtos")
      .insert({
        nome: prodNome.trim(),
        preco_venda: prodPrecoVenda,
        preco_custo: prodCusto,
        categoria_id: prodCategoria,
        estabelecimento_id: estabelecimentoId,
        controla_estoque: true,
      })
      .select("id")
      .single();
    setSaving(false);
    if (error) { toast.error(error.message); return; }
    setProdutos(prev => [...prev, { id: data.id, nome: prodNome.trim(), preco: prodPrecoVenda }]);
    setProdNome(""); setProdPrecoVenda(0); setProdCusto(0);
    toast.success("Produto adicionado!");
  };

  const handleAddInsumo = async () => {
    if (!insumoNome.trim()) { toast.error("Informe o nome"); return; }
    setSaving(true);
    const { data, error } = await supabase
      .from("insumos")
      .insert({
        nome: insumoNome.trim(),
        unidade_medida: insumoUnidade,
        custo_unitario_atual: insumoCusto,
        estabelecimento_id: estabelecimentoId,
      })
      .select("id")
      .single();
    setSaving(false);
    if (error) { toast.error(error.message); return; }
    setInsumos(prev => [...prev, { id: data.id, nome: insumoNome.trim(), unidade: insumoUnidade, custo: insumoCusto }]);
    setInsumoNome(""); setInsumoCusto(0);
    toast.success("Insumo adicionado!");
  };

  const handleAddPreparo = async () => {
    if (!preparoNome.trim()) { toast.error("Informe o nome"); return; }
    const rendimento = parseFloat(preparoRendimento.replace(",", ".")) || 1;
    setSaving(true);
    const { data, error } = await supabase
      .from("preparos" as any)
      .insert({
        nome: preparoNome.trim(),
        rendimento,
        estabelecimento_id: estabelecimentoId,
      })
      .select("id")
      .single();
    if (error) { setSaving(false); toast.error(error.message); return; }
    // insert preparo_itens
    if (preparoInsumos.length > 0) {
      await supabase.from("preparo_itens").insert(
        preparoInsumos.map(pi => ({
          preparo_id: (data as any).id,
          insumo_id: pi.insumo_id,
          quantidade_usada: parseFloat(pi.qtd.replace(",", ".")) || 0,
        }))
      );
    }
    setSaving(false);
    setPreparos(prev => [...prev, { id: (data as any).id, nome: preparoNome.trim(), rendimento }]);
    setPreparoNome(""); setPreparoRendimento(""); setPreparoInsumos([]);
    toast.success("Preparo adicionado!");
  };

  const handleAddProdutoB = async () => {
    if (!prodBNome.trim()) { toast.error("Informe o nome"); return; }
    if (prodBPreco <= 0) { toast.error("Informe o preço de venda"); return; }
    if (!prodBCategoria) { toast.error("Selecione uma categoria"); return; }
    setSaving(true);
    // Calculate cost from composition
    let custoTotal = 0;
    for (const comp of prodBComposicao) {
      const qtd = parseFloat(comp.qtd.replace(",", ".")) || 0;
      if (comp.tipo === "insumo") {
        const ins = insumos.find(i => i.id === comp.id);
        custoTotal += (ins?.custo || 0) * qtd;
      }
    }
    const { data, error } = await supabase
      .from("produtos")
      .insert({
        nome: prodBNome.trim(),
        preco_venda: prodBPreco,
        preco_custo: custoTotal,
        categoria_id: prodBCategoria,
        estabelecimento_id: estabelecimentoId,
        controla_estoque: true,
      })
      .select("id")
      .single();
    setSaving(false);
    if (error) { toast.error(error.message); return; }
    setProdutosB(prev => [...prev, { id: data.id, nome: prodBNome.trim(), preco: prodBPreco }]);
    setProdBNome(""); setProdBPreco(0); setProdBComposicao([]);
    toast.success("Produto adicionado!");
  };

  const handleStep6KDS = async () => {
    if (usaKds === null) { toast.error("Escolha uma opção"); return; }
    setSaving(true);
    await supabase
      .from("estabelecimentos")
      .update({ usa_kds: usaKds } as any)
      .eq("id", estabelecimentoId);
    setSaving(false);
    await goNext(7);
  };

  const handleStep7 = async () => {
    setSaving(true);
    const { error } = await supabase.from("caixas").insert({
      estabelecimento_id: estabelecimentoId,
      aberto_por: usuario!.id,
      valor_inicial: valorCaixa,
      status: "aberto",
    });
    setSaving(false);
    if (error) { toast.error(error.message); return; }
    await loadSummaryAndAdvance(true);
  };

  const handleSkipStep7 = async () => {
    await loadSummaryAndAdvance(false);
  };

  const loadSummaryAndAdvance = async (caixaAberto: boolean) => {
    const [catCount, prodCount] = await Promise.all([
      supabase.from("categorias").select("id", { count: "exact", head: true }).eq("estabelecimento_id", estabelecimentoId),
      supabase.from("produtos").select("id", { count: "exact", head: true }).eq("estabelecimento_id", estabelecimentoId),
    ]);
    setSummary({ categorias: catCount.count ?? 0, produtos: prodCount.count ?? 0, caixaAberto });
    await goNext(8);
  };

  const handleComplete = async () => {
    setSaving(true);
    await supabase
      .from("estabelecimentos")
      .update({ onboarding_concluido: true, onboarding_step: 8 } as any)
      .eq("id", estabelecimentoId);
    setSaving(false);
    onComplete();
  };

  const activeTheme = mounted ? (theme === "system" ? resolvedTheme : theme) : "dark";
  const isDark = activeTheme === "dark";

  // ── Shared UI (Dynamic Theme & Orange Accents) ──
  const inputClass = `flex h-12 w-full rounded-2xl border ${
    isDark
      ? "border-white/10 bg-[#0a0a0a] text-white placeholder:text-zinc-600 focus:border-orange-500 focus:ring-orange-500"
      : "border-zinc-200 bg-zinc-50 text-zinc-900 placeholder:text-zinc-400 focus:border-orange-500 focus:ring-orange-500"
  } px-4 py-2 text-sm focus:outline-none focus:ring-1 transition-all`;

  const labelClass = "text-[10px] font-bold uppercase tracking-widest text-zinc-500 mb-2 block";
  
  const chipClass = `inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold ${
    isDark
      ? "bg-orange-500/10 border border-orange-500/20 text-orange-400"
      : "bg-orange-50 border border-orange-200 text-orange-600"
  }`;

  const cardSelectClass = (selected: boolean) =>
    `flex flex-col items-center gap-3 p-6 rounded-2xl border-2 cursor-pointer transition-all text-center ${
      selected
        ? (isDark ? "border-orange-500 bg-orange-500/10 text-white" : "border-orange-500 bg-orange-50/50 text-orange-950")
        : (isDark ? "border-white/10 bg-[#0a0a0a] text-zinc-400 hover:border-white/20" : "border-zinc-200 bg-zinc-50 text-zinc-500 hover:border-zinc-300 hover:bg-zinc-100/50")
    }`;

  const SelectField = ({ value, onChange, options, placeholder }: { value: string; onChange: (v: string) => void; options: { value: string; label: string }[]; placeholder: string }) => (
    <select
      value={value}
      onChange={e => onChange(e.target.value)}
      className={`${inputClass} appearance-none`}
    >
      <option value="" className={isDark ? "bg-[#0a0a0a] text-zinc-500" : "bg-white text-zinc-500"}>{placeholder}</option>
      {options.map(o => (
        <option key={o.value} value={o.value} className={isDark ? "bg-[#0a0a0a] text-white" : "bg-white text-zinc-900"}>{o.label}</option>
      ))}
    </select>
  );

  return (
    <div className={`fixed inset-0 z-[100] flex flex-col ${isDark ? "bg-[#09090b] text-white" : "bg-white text-zinc-900"}`}>
      {/* Progress bar */}
      <div className={`px-6 pt-6 pb-2 border-b ${isDark ? "border-white/5" : "border-zinc-100"}`}>
        <div className="flex items-center justify-between mb-2">
          <span className="text-[10px] font-bold uppercase tracking-widest text-zinc-500">
            Passo {Math.min(step, 7)} de 7
          </span>
          <span className="text-[10px] font-bold uppercase tracking-widest text-orange-500">
            {Math.round(progressPercent)}%
          </span>
        </div>
        <div className={`h-2 w-full rounded-full ${isDark ? "bg-zinc-800" : "bg-zinc-100"} overflow-hidden`}>
          <div
            className="h-full rounded-full bg-gradient-to-r from-orange-400 to-amber-500 transition-all duration-500"
            style={{ width: `${progressPercent}%` }}
          />
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto px-6 py-8">
        <div className="mx-auto max-w-lg">

          {/* ═══ STEP 1: Estabelecimento ═══ */}
          {step === 1 && (
            <div className="space-y-6">
              <div className="text-center mb-2">
                <div className={`mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl ${isDark ? "bg-orange-500/10 border border-orange-500/20" : "bg-orange-50 border border-orange-100"}`}>
                  <Store className="h-8 w-8 text-orange-500" />
                </div>
                <h2 className={`text-xl font-bold ${isDark ? "text-white" : "text-zinc-900"}`}>Sobre seu estabelecimento</h2>
                <p className="mt-1 text-sm text-zinc-500">Vamos começar com as informações básicas</p>
              </div>

              <div>
                <label className={labelClass}>Nome do estabelecimento *</label>
                <input className={inputClass} placeholder="Ex: Restaurante Sabor & Arte" value={nomeEstab} onChange={e => setNomeEstab(e.target.value)} autoFocus />
              </div>

              <div>
                <label className={labelClass}>Modo de comanda</label>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { value: "numero_sequencial", label: "Sequencial", icon: ListOrdered },
                    { value: "nome_cliente", label: "Nome", icon: User },
                    { value: "numero_mesa", label: "Mesa", icon: Grid3X3 },
                  ].map(opt => {
                    const Icon = opt.icon;
                    const selected = estiloComanda === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => setEstiloComanda(opt.value)}
                        className={`flex flex-col items-center gap-2 p-4 rounded-xl border-2 transition-all cursor-pointer ${
                          selected
                            ? (isDark ? "border-orange-500 bg-orange-500/10 text-white" : "border-orange-500 bg-orange-50 text-orange-600")
                            : (isDark ? "border-white/10 text-zinc-500 hover:border-white/20 bg-[#0a0a0a]" : "border-zinc-200 bg-zinc-50 text-zinc-500 hover:border-zinc-300 hover:bg-zinc-100/50")
                        }`}
                      >
                        <Icon className="h-5 w-5" />
                        <span className="text-xs font-bold">{opt.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {estiloComanda === "numero_mesa" && (
                <div>
                  <label className={labelClass}>Quantas mesas tem? *</label>
                  <input className={inputClass} type="number" min="1" placeholder="Ex: 10" value={totalMesas} onChange={e => setTotalMesas(e.target.value)} />
                </div>
              )}

              <div>
                <label className={labelClass}>Qual tema você prefere?</label>
                <p className="text-xs text-zinc-500 mb-3">Escolha e veja a mudança em tempo real.</p>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => { setTheme("light"); supabase.from("estabelecimentos").update({ tema: "light" } as any).eq("id", estabelecimentoId); }}
                    className={`flex flex-col items-center gap-3 p-5 rounded-2xl border-2 transition-all cursor-pointer ${
                      activeTheme === "light"
                        ? (isDark ? "border-orange-500 bg-orange-500/10 text-white" : "border-orange-500 bg-orange-50 text-orange-600")
                        : (isDark ? "border-white/10 text-zinc-500 hover:border-white/20 bg-[#0a0a0a]" : "border-zinc-200 bg-zinc-50 text-zinc-500 hover:border-zinc-300 hover:bg-zinc-100/50")
                    }`}
                  >
                    <Sun className="h-7 w-7" />
                    <span className="text-sm font-bold">Claro</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => { setTheme("dark"); supabase.from("estabelecimentos").update({ tema: "dark" } as any).eq("id", estabelecimentoId); }}
                    className={`flex flex-col items-center gap-3 p-5 rounded-2xl border-2 transition-all cursor-pointer ${
                      activeTheme === "dark"
                        ? (isDark ? "border-orange-500 bg-orange-500/10 text-white" : "border-orange-500 bg-orange-50 text-orange-600")
                        : (isDark ? "border-white/10 text-zinc-500 hover:border-white/20 bg-[#0a0a0a]" : "border-zinc-200 bg-zinc-50 text-zinc-500 hover:border-zinc-300 hover:bg-zinc-100/50")
                    }`}
                  >
                    <Moon className="h-7 w-7" />
                    <span className="text-sm font-bold">Escuro</span>
                  </button>
                </div>
              </div>

              <button
                onClick={handleStep1}
                disabled={saving || !nomeEstab.trim()}
                className="w-full h-12 rounded-2xl bg-orange-500 text-white font-bold text-sm hover:bg-orange-600 disabled:opacity-50 transition-all flex items-center justify-center gap-2"
              >
                {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <><span>Avançar</span><ChevronRight className="h-4 w-4" /></>}
              </button>
            </div>
          )}

          {/* ═══ STEP 2: Financeiro ═══ */}
          {step === 2 && (
            <div className="space-y-6">
              <div className="text-center mb-2">
                <div className={`mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl ${isDark ? "bg-orange-500/10 border border-orange-500/20" : "bg-orange-50 border border-orange-100"}`}>
                  <CreditCard className="h-8 w-8 text-orange-500" />
                </div>
                <h2 className={`text-xl font-bold ${isDark ? "text-white" : "text-zinc-900"}`}>Configurações financeiras</h2>
                <p className="mt-1 text-sm text-zinc-500">Essas informações ajudam nos relatórios</p>
              </div>

              <div>
                <label className={labelClass}>Regime tributário</label>
                <div className="space-y-2">
                  {[
                    { value: "simples" as const, label: "Simples Nacional (DAS)" },
                    { value: "presumido" as const, label: "Lucro Presumido" },
                    { value: "nenhum" as const, label: "Não sei / Não pago" },
                  ].map(opt => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setRegimeTrib(opt.value)}
                      className={`w-full text-left px-4 py-3 rounded-xl border-2 text-sm font-bold transition-all ${
                        regimeTrib === opt.value
                          ? (isDark ? "border-orange-500 bg-orange-500/10 text-white" : "border-orange-500 bg-orange-50 text-orange-600")
                          : (isDark ? "border-white/10 text-zinc-400 hover:border-white/20 bg-[#0a0a0a]" : "border-zinc-200 bg-zinc-50 text-zinc-500 hover:border-zinc-300 hover:bg-zinc-100/50")
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {regimeTrib === "simples" && (
                <div>
                  <label className={labelClass}>Valor do DAS mensal</label>
                  <CurrencyInput value={valorDas} onChange={setValorDas} className="h-12 rounded-2xl" />
                </div>
              )}

              {regimeTrib === "presumido" && (
                <div>
                  <label className={labelClass}>Percentual sobre faturamento (%)</label>
                  <input className={inputClass} type="number" min="0" max="100" step="0.01" placeholder="Ex: 6.5" value={percImposto} onChange={e => setPercImposto(e.target.value)} />
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className={labelClass}>Taxa crédito (%)</label>
                  <input className={inputClass} type="number" min="0" max="100" step="0.01" placeholder="0.00" value={taxaCredito} onChange={e => setTaxaCredito(e.target.value)} />
                </div>
                <div>
                  <label className={labelClass}>Taxa débito (%)</label>
                  <input className={inputClass} type="number" min="0" max="100" step="0.01" placeholder="0.00" value={taxaDebito} onChange={e => setTaxaDebito(e.target.value)} />
                </div>
              </div>

              <div>
                <label className={labelClass}>Dia de fechamento financeiro</label>
                <input className={inputClass} type="number" min="1" max="28" value={diaFechamento} onChange={e => setDiaFechamento(e.target.value)} />
              </div>

              <div className="flex gap-3">
                <button onClick={goBack} className={`h-12 px-6 rounded-2xl border ${isDark ? "border-white/10 text-white hover:bg-white/5" : "border-zinc-200 bg-zinc-50 text-zinc-700 hover:bg-zinc-100 hover:border-zinc-300"} font-bold text-sm transition-all flex items-center gap-2`}>
                  <ChevronLeft className="h-4 w-4" /> Voltar
                </button>
                <button onClick={handleStep2} disabled={saving} className="flex-1 h-12 rounded-2xl bg-orange-500 text-white font-bold text-sm hover:bg-orange-600 disabled:opacity-50 transition-all flex items-center justify-center gap-2">
                  {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <><span>Avançar</span><ChevronRight className="h-4 w-4" /></>}
                </button>
              </div>
            </div>
          )}

          {/* ═══ STEP 3: Categorias ═══ */}
          {step === 3 && (
            <div className="space-y-6">
              <div className="text-center mb-2">
                <div className={`mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl ${isDark ? "bg-orange-500/10 border border-orange-500/20" : "bg-orange-50 border border-orange-100"}`}>
                  <Tag className="h-8 w-8 text-orange-500" />
                </div>
                <h2 className={`text-xl font-bold ${isDark ? "text-white" : "text-zinc-900"}`}>Categorias do cardápio</h2>
                <p className="mt-1 text-sm text-zinc-500">Categorias organizam seu cardápio. Ex: Lanches, Bebidas, Sobremesas.</p>
              </div>

              <div className="flex gap-2">
                <input className={`${inputClass} flex-1`} placeholder="Nome da categoria" value={catNome} onChange={e => setCatNome(e.target.value)} onKeyDown={e => e.key === "Enter" && handleAddCategoria()} autoFocus />
                <button onClick={handleAddCategoria} disabled={saving || !catNome.trim()} className="h-12 w-12 rounded-2xl bg-orange-500 text-white flex items-center justify-center hover:bg-orange-600 disabled:opacity-50 transition-all shrink-0">
                  {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-5 w-5" />}
                </button>
              </div>

              {categorias.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {categorias.map(c => (
                    <span key={c.id} className={chipClass}>{c.nome}</span>
                  ))}
                </div>
              )}

              <div className="flex gap-3">
                <button onClick={goBack} className={`h-12 px-6 rounded-2xl border ${isDark ? "border-white/10 text-white hover:bg-white/5" : "border-zinc-200 bg-zinc-50 text-zinc-700 hover:bg-zinc-100 hover:border-zinc-300"} font-bold text-sm transition-all flex items-center gap-2`}>
                  <ChevronLeft className="h-4 w-4" /> Voltar
                </button>
                <button
                  onClick={() => goNext(4)}
                  disabled={categorias.length === 0}
                  className="flex-1 h-12 rounded-2xl bg-orange-500 text-white font-bold text-sm hover:bg-orange-600 disabled:opacity-50 transition-all flex items-center justify-center gap-2"
                >
                  Avançar <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          )}

          {/* ═══ STEP 4: Controle de custos ═══ */}
          {step === 4 && (
            <div className="space-y-6">
              <div className="text-center mb-2">
                <div className={`mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl ${isDark ? "bg-orange-500/10 border border-orange-500/20" : "bg-orange-50 border border-orange-100"}`}>
                  <Calculator className="h-8 w-8 text-orange-500" />
                </div>
                <h2 className={`text-xl font-bold ${isDark ? "text-white" : "text-zinc-900"}`}>Como controlar os custos?</h2>
                <p className="mt-1 text-sm text-zinc-500">Escolha o método que melhor se adapta ao seu negócio</p>
              </div>

              <div className="grid grid-cols-1 gap-4">
                <button type="button" onClick={() => setCostMode("manual")} className={cardSelectClass(costMode === "manual")}>
                  <DollarSign className="h-8 w-8" />
                  <span className="text-base font-bold">Custo manual</span>
                  <span className="text-xs text-zinc-500">Você informa o custo de cada produto diretamente. Mais simples e rápido.</span>
                </button>

                <button type="button" onClick={() => setCostMode("ingredients")} className={cardSelectClass(costMode === "ingredients")}>
                  <ClipboardList className="h-8 w-8" />
                  <span className="text-base font-bold">Por ingredientes</span>
                  <span className="text-xs text-zinc-500">O sistema calcula o custo automaticamente com base nos ingredientes. Mais preciso.</span>
                </button>
              </div>

              <div className="flex gap-3">
                <button onClick={goBack} className={`h-12 px-6 rounded-2xl border ${isDark ? "border-white/10 text-white hover:bg-white/5" : "border-zinc-200 bg-zinc-50 text-zinc-700 hover:bg-zinc-100 hover:border-zinc-300"} font-bold text-sm transition-all flex items-center gap-2`}>
                  <ChevronLeft className="h-4 w-4" /> Voltar
                </button>
                <button
                  onClick={() => goNext(5)}
                  disabled={!costMode}
                  className="flex-1 h-12 rounded-2xl bg-orange-500 text-white font-bold text-sm hover:bg-orange-600 disabled:opacity-50 transition-all flex items-center justify-center gap-2"
                >
                  Avançar <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          )}

          {/* ═══ STEP 5A: Produtos (manual) ═══ */}
          {step === 5 && costMode === "manual" && (
            <div className="space-y-6">
              <div className="text-center mb-2">
                <div className={`mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl ${isDark ? "bg-orange-500/10 border border-orange-500/20" : "bg-orange-50 border border-orange-100"}`}>
                  <Package className="h-8 w-8 text-orange-500" />
                </div>
                <h2 className={`text-xl font-bold ${isDark ? "text-white" : "text-zinc-900"}`}>Adicione seus produtos</h2>
                <p className="mt-1 text-sm text-zinc-500">Crie os itens do seu cardápio com preço e custo</p>
              </div>

              <div className="space-y-3">
                <div>
                  <label className={labelClass}>Nome do produto *</label>
                  <input className={inputClass} placeholder="Ex: X-Burger" value={prodNome} onChange={e => setProdNome(e.target.value)} />
                </div>
                <div>
                  <label className={labelClass}>Categoria *</label>
                  <SelectField value={prodCategoria} onChange={setProdCategoria} options={categorias.map(c => ({ value: c.id, label: c.nome }))} placeholder="Selecione..." />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className={labelClass}>Preço de venda *</label>
                    <CurrencyInput value={prodPrecoVenda} onChange={setProdPrecoVenda} className="h-12 rounded-2xl" />
                  </div>
                  <div>
                    <label className={labelClass}>Custo (opcional)</label>
                    <CurrencyInput value={prodCusto} onChange={setProdCusto} className="h-12 rounded-2xl" />
                  </div>
                </div>
                <button onClick={handleAddProdutoManual} disabled={saving || !prodNome.trim() || prodPrecoVenda <= 0 || !prodCategoria} className={`w-full h-10 rounded-xl border ${isDark ? "bg-white/5 border-white/10 text-white hover:bg-white/10" : "bg-zinc-50 border-zinc-200 text-zinc-700 hover:bg-zinc-100"} font-bold text-sm disabled:opacity-50 transition-all flex items-center justify-center gap-2`}>
                  {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <><Plus className="h-4 w-4" /> Adicionar produto</>}
                </button>
              </div>

              {produtos.length > 0 && (
                <div className="space-y-2">
                  <label className={labelClass}>Produtos criados ({produtos.length})</label>
                  {produtos.map(p => (
                    <div key={p.id} className={`flex items-center justify-between rounded-xl border ${isDark ? "bg-white/5 border-white/5" : "bg-zinc-50 border-zinc-200"} px-4 py-3`}>
                      <span className={`text-sm font-bold ${isDark ? "text-white" : "text-zinc-900"}`}>{p.nome}</span>
                      <span className="text-sm text-orange-500 font-bold">R$ {p.preco.toFixed(2).replace(".", ",")}</span>
                    </div>
                  ))}
                </div>
              )}

              <div className="flex gap-3">
                <button onClick={goBack} className={`h-12 px-6 rounded-2xl border ${isDark ? "border-white/10 text-white hover:bg-white/5" : "border-zinc-200 bg-zinc-50 text-zinc-700 hover:bg-zinc-100 hover:border-zinc-300"} font-bold text-sm transition-all flex items-center gap-2`}>
                  <ChevronLeft className="h-4 w-4" /> Voltar
                </button>
                <button onClick={() => goNext(6)} disabled={produtos.length === 0} className="flex-1 h-12 rounded-2xl bg-orange-500 text-white font-bold text-sm hover:bg-orange-600 disabled:opacity-50 transition-all flex items-center justify-center gap-2">
                  Avançar <ChevronRight className="h-4 w-4" />
                </button>
              </div>
              {produtos.length === 0 && (
                <button onClick={() => goNext(6)} className={`w-full h-9 rounded-xl ${isDark ? "text-zinc-500 hover:text-zinc-300" : "text-zinc-400 hover:text-zinc-600"} text-xs font-medium transition-all`}>
                  Pular etapa →
                </button>
              )}
            </div>
          )}

          {/* ═══ STEP 5B: Ingredients path ═══ */}
          {step === 5 && costMode === "ingredients" && (
            <div className="space-y-6">
              {/* Sub-step tabs */}
              <div className={`flex rounded-xl border ${isDark ? "bg-white/5 border-white/5" : "bg-zinc-100 border-zinc-200"} p-1`}>
                {([
                  { key: "insumos" as const, label: "Insumos" },
                  { key: "preparos" as const, label: "Preparos" },
                  { key: "produtos" as const, label: "Produtos" },
                ] as const).map(tab => (
                  <button
                    key={tab.key}
                    onClick={() => setSub5B(tab.key)}
                    className={`flex-1 py-2 rounded-lg text-xs font-bold transition-all ${
                      sub5B === tab.key
                        ? "bg-orange-500 text-white shadow-sm"
                        : (isDark ? "text-zinc-500 hover:text-white" : "text-zinc-500 hover:text-zinc-900")
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              {/* 5B Sub 1: Insumos */}
              {sub5B === "insumos" && (
                <div className="space-y-4">
                  <div className="text-center">
                    <h2 className={`text-lg font-bold ${isDark ? "text-white" : "text-zinc-900"}`}>Cadastre seus insumos</h2>
                    <p className="text-sm text-zinc-500">Insumos são seus ingredientes. Ex: Farinha, Carne, Queijo.</p>
                  </div>
                  <div className="space-y-3">
                    <div>
                      <label className={labelClass}>Nome do insumo</label>
                      <input className={inputClass} placeholder="Ex: Farinha de trigo" value={insumoNome} onChange={e => setInsumoNome(e.target.value)} />
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className={labelClass}>Unidade</label>
                        <SelectField value={insumoUnidade} onChange={setInsumoUnidade} options={[
                          { value: "kg", label: "kg" }, { value: "g", label: "g" }, { value: "L", label: "L" },
                          { value: "ml", label: "ml" }, { value: "unidade", label: "unidade" },
                        ]} placeholder="Selecione" />
                      </div>
                      <div>
                        <label className={labelClass}>Custo unitário</label>
                        <CurrencyInput value={insumoCusto} onChange={setInsumoCusto} className="h-12 rounded-2xl" />
                      </div>
                    </div>
                    <button onClick={handleAddInsumo} disabled={saving || !insumoNome.trim()} className={`w-full h-10 rounded-xl border ${isDark ? "bg-white/5 border-white/10 text-white hover:bg-white/10" : "bg-zinc-50 border-zinc-200 text-zinc-700 hover:bg-zinc-100"} font-bold text-sm disabled:opacity-50 transition-all flex items-center justify-center gap-2`}>
                      {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <><Plus className="h-4 w-4" /> Adicionar insumo</>}
                    </button>
                  </div>
                  {insumos.length > 0 && (
                    <div className="space-y-2">
                      {insumos.map(i => (
                        <div key={i.id} className={`flex items-center justify-between rounded-xl border ${isDark ? "bg-white/5 border-white/5" : "bg-zinc-50 border-zinc-200"} px-4 py-3`}>
                          <span className={`text-sm font-bold ${isDark ? "text-white" : "text-zinc-900"}`}>{i.nome}</span>
                          <span className={`text-xs ${isDark ? "text-zinc-400" : "text-zinc-500"}`}>{i.unidade}</span>
                        </div>
                      ))}
                    </div>
                  )}
                  <button onClick={() => { if (insumos.length > 0) setSub5B("preparos"); else toast.error("Adicione ao menos 1 insumo"); }} className="w-full h-12 rounded-2xl bg-orange-500 text-white font-bold text-sm hover:bg-orange-600 disabled:opacity-50 transition-all flex items-center justify-center gap-2">
                    Avançar para preparos <ArrowRight className="h-4 w-4" />
                  </button>
                </div>
              )}

              {/* 5B Sub 2: Preparos */}
              {sub5B === "preparos" && (
                <div className="space-y-4">
                  <div className="text-center">
                    <h2 className={`text-lg font-bold ${isDark ? "text-white" : "text-zinc-900"}`}>Preparos (opcional)</h2>
                    <p className="text-sm text-zinc-500">Preparos são receitas feitas com insumos. Ex: Molho especial, Massa de pizza.</p>
                  </div>
                  <div className="space-y-3">
                    <div>
                      <label className={labelClass}>Nome do preparo</label>
                      <input className={inputClass} placeholder="Ex: Molho especial" value={preparoNome} onChange={e => setPreparoNome(e.target.value)} />
                    </div>
                    <div>
                      <label className={labelClass}>Rendimento (porções)</label>
                      <input className={inputClass} type="number" min="1" placeholder="Ex: 10" value={preparoRendimento} onChange={e => setPreparoRendimento(e.target.value)} />
                    </div>
                    {/* Insumos do preparo */}
                    <div>
                      <label className={labelClass}>Insumos usados</label>
                      {preparoInsumos.map((pi, idx) => (
                        <div key={idx} className="flex items-center gap-2 mb-2">
                          <span className={`text-xs flex-1 truncate ${isDark ? "text-white" : "text-zinc-900"}`}>{pi.nome}</span>
                          <input className={`${inputClass} w-20 h-9 text-xs`} placeholder="Qtd" value={pi.qtd} onChange={e => {
                            const copy = [...preparoInsumos]; copy[idx].qtd = e.target.value; setPreparoInsumos(copy);
                          }} />
                          <button onClick={() => setPreparoInsumos(prev => prev.filter((_, i) => i !== idx))} className="text-red-500 hover:text-red-600"><X className="h-4 w-4" /></button>
                        </div>
                      ))}
                      <SelectField value="" onChange={v => {
                        const ins = insumos.find(i => i.id === v);
                        if (ins) setPreparoInsumos(prev => [...prev, { insumo_id: ins.id, nome: ins.nome, qtd: "" }]);
                      }} options={insumos.filter(i => !preparoInsumos.some(pi => pi.insumo_id === i.id)).map(i => ({ value: i.id, label: i.nome }))} placeholder="+ Adicionar insumo" />
                    </div>
                    <button onClick={handleAddPreparo} disabled={saving || !preparoNome.trim()} className={`w-full h-10 rounded-xl border ${isDark ? "bg-white/5 border-white/10 text-white hover:bg-white/10" : "bg-zinc-50 border-zinc-200 text-zinc-700 hover:bg-zinc-100"} font-bold text-sm disabled:opacity-50 transition-all flex items-center justify-center gap-2`}>
                      {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <><Plus className="h-4 w-4" /> Adicionar preparo</>}
                    </button>
                  </div>
                  {preparos.length > 0 && (
                    <div className="space-y-2">
                      {preparos.map(p => (
                        <div key={p.id} className={`flex items-center justify-between rounded-xl border ${isDark ? "bg-white/5 border-white/5" : "bg-zinc-50 border-zinc-200"} px-4 py-3`}>
                          <span className={`text-sm font-bold ${isDark ? "text-white" : "text-zinc-900"}`}>{p.nome}</span>
                        </div>
                      ))}
                    </div>
                  )}
                  <div className="flex gap-3">
                    <button onClick={() => setSub5B("insumos")} className={`h-12 px-6 rounded-2xl border ${isDark ? "border-white/10 text-white hover:bg-white/5" : "border-zinc-200 bg-zinc-50 text-zinc-700 hover:bg-zinc-100 hover:border-zinc-300"} font-bold text-sm transition-all flex items-center gap-2`}>
                      <ChevronLeft className="h-4 w-4" /> Insumos
                    </button>
                    <button onClick={() => setSub5B("produtos")} className="flex-1 h-12 rounded-2xl bg-orange-500 text-white font-bold text-sm hover:bg-orange-600 transition-all flex items-center justify-center gap-2">
                      Avançar para produtos <ArrowRight className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              )}

              {/* 5B Sub 3: Produtos */}
              {sub5B === "produtos" && (
                <div className="space-y-4">
                  <div className="text-center">
                    <h2 className={`text-lg font-bold ${isDark ? "text-white" : "text-zinc-900"}`}>Crie seus produtos</h2>
                    <p className="text-sm text-zinc-500">Monte a composição com insumos e preparos</p>
                  </div>
                  <div className="space-y-3">
                    <div>
                      <label className={labelClass}>Nome do produto</label>
                      <input className={inputClass} placeholder="Ex: X-Burger" value={prodBNome} onChange={e => setProdBNome(e.target.value)} />
                    </div>
                    <div>
                      <label className={labelClass}>Categoria</label>
                      <SelectField value={prodBCategoria} onChange={setProdBCategoria} options={categorias.map(c => ({ value: c.id, label: c.nome }))} placeholder="Selecione..." />
                    </div>
                    <div>
                      <label className={labelClass}>Preço de venda</label>
                      <CurrencyInput value={prodBPreco} onChange={setProdBPreco} className="h-12 rounded-2xl" />
                    </div>
                    {/* Composição */}
                    <div>
                      <label className={labelClass}>Composição</label>
                      {prodBComposicao.map((comp, idx) => (
                        <div key={idx} className="flex items-center gap-2 mb-2">
                          <span className={`text-xs flex-1 truncate ${isDark ? "text-white" : "text-zinc-900"}`}>{comp.nome}</span>
                          <input className={`${inputClass} w-20 h-9 text-xs`} placeholder="Qtd" value={comp.qtd} onChange={e => {
                            const copy = [...prodBComposicao]; copy[idx].qtd = e.target.value; setProdBComposicao(copy);
                          }} />
                          <button onClick={() => setProdBComposicao(prev => prev.filter((_, i) => i !== idx))} className="text-red-500 hover:text-red-600"><X className="h-4 w-4" /></button>
                        </div>
                      ))}
                      <div className="flex gap-2">
                        <SelectField value="" onChange={v => {
                          const ins = insumos.find(i => i.id === v);
                          if (ins) setProdBComposicao(prev => [...prev, { tipo: "insumo", id: ins.id, nome: ins.nome, qtd: "" }]);
                        }} options={insumos.filter(i => !prodBComposicao.some(c => c.id === i.id && c.tipo === "insumo")).map(i => ({ value: i.id, label: i.nome }))} placeholder="+ Insumo" />
                        {preparos.length > 0 && (
                          <SelectField value="" onChange={v => {
                            const p = preparos.find(p => p.id === v);
                            if (p) setProdBComposicao(prev => [...prev, { tipo: "preparo", id: p.id, nome: p.nome, qtd: "" }]);
                          }} options={preparos.filter(p => !prodBComposicao.some(c => c.id === p.id && c.tipo === "preparo")).map(p => ({ value: p.id, label: p.nome }))} placeholder="+ Preparo" />
                        )}
                      </div>
                    </div>
                    <button onClick={handleAddProdutoB} disabled={saving || !prodBNome.trim() || prodBPreco <= 0 || !prodBCategoria} className={`w-full h-10 rounded-xl border ${isDark ? "bg-white/5 border-white/10 text-white hover:bg-white/10" : "bg-zinc-50 border-zinc-200 text-zinc-700 hover:bg-zinc-100"} font-bold text-sm disabled:opacity-50 transition-all flex items-center justify-center gap-2`}>
                      {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <><Plus className="h-4 w-4" /> Adicionar produto</>}
                    </button>
                  </div>
                  {produtosB.length > 0 && (
                    <div className="space-y-2">
                      {produtosB.map(p => (
                        <div key={p.id} className={`flex items-center justify-between rounded-xl border ${isDark ? "bg-white/5 border-white/5" : "bg-zinc-50 border-zinc-200"} px-4 py-3`}>
                          <span className={`text-sm font-bold ${isDark ? "text-white" : "text-zinc-900"}`}>{p.nome}</span>
                          <span className="text-sm text-orange-500 font-bold">R$ {p.preco.toFixed(2).replace(".", ",")}</span>
                        </div>
                      ))}
                    </div>
                  )}
                  <div className="flex gap-3">
                    <button onClick={() => setSub5B("preparos")} className={`h-12 px-6 rounded-2xl border ${isDark ? "border-white/10 text-white hover:bg-white/5" : "border-zinc-200 bg-zinc-50 text-zinc-700 hover:bg-zinc-100 hover:border-zinc-300"} font-bold text-sm transition-all flex items-center gap-2`}>
                      <ChevronLeft className="h-4 w-4" /> Preparos
                    </button>
                    <button onClick={() => goNext(6)} disabled={produtosB.length === 0} className="flex-1 h-12 rounded-2xl bg-orange-500 text-white font-bold text-sm hover:bg-orange-600 disabled:opacity-50 transition-all flex items-center justify-center gap-2">
                      Avançar <ChevronRight className="h-4 w-4" />
                    </button>
                  </div>
                  {produtosB.length === 0 && (
                    <button onClick={() => goNext(6)} className={`w-full h-9 rounded-xl ${isDark ? "text-zinc-500 hover:text-zinc-300" : "text-zinc-400 hover:text-zinc-600"} text-xs font-medium transition-all`}>
                      Pular etapa →
                    </button>
                  )}
                </div>
              )}

              {/* Back button for step 5B overall */}
              {sub5B === "insumos" && (
                <button onClick={goBack} className={`w-full h-10 rounded-xl border ${isDark ? "bg-white/5 border-white/10 text-white hover:bg-white/10" : "bg-zinc-50 border-zinc-200 text-zinc-700 hover:bg-zinc-100 hover:border-zinc-300"} font-bold text-xs transition-all flex items-center justify-center gap-2`}>
                  <ChevronLeft className="h-4 w-4" /> Voltar ao passo anterior
                </button>
              )}
            </div>
          )}

          {/* ═══ STEP 6: Painel de Produção (KDS) ═══ */}
          {step === 6 && (
            <div className="space-y-6">
              <div className="text-center mb-2">
                <div className={`mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl ${isDark ? "bg-orange-500/10 border border-orange-500/20" : "bg-orange-50 border border-orange-100"}`}>
                  <ChefHat className="h-8 w-8 text-orange-500" />
                </div>
                <h2 className={`text-xl font-bold ${isDark ? "text-white" : "text-zinc-900"}`}>Painel de Produção (KDS)</h2>
                <p className="mt-1 text-sm text-zinc-500">
                  Você utiliza um painel de produção na cozinha?
                </p>
              </div>

              <div className={`rounded-2xl border ${isDark ? "bg-white/5 border-white/5" : "bg-zinc-50 border-zinc-200"} p-4 space-y-3 text-left`}>
                <p className={`text-sm leading-relaxed ${isDark ? "text-zinc-300" : "text-zinc-700"}`}>
                  O <strong className={isDark ? "text-white" : "text-zinc-900"}>Painel de Produção</strong> (KDS) é uma tela dedicada para a cozinha ou área de preparo. Quando ativado:
                </p>
                <ul className={`space-y-2 text-sm ${isDark ? "text-zinc-400" : "text-zinc-600"}`}>
                  <li className="flex items-start gap-2">
                    <span className="text-orange-500 mt-0.5">✓</span>
                    <span>Pedidos aparecem automaticamente na tela da cozinha em tempo real</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="text-orange-500 mt-0.5">✓</span>
                    <span>Controle de <strong className={isDark ? "text-white" : "text-zinc-900"}>tempo de produção</strong> de cada pedido</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="text-orange-500 mt-0.5">✓</span>
                    <span>Informação de quanto tempo cada comanda demorou para ser produzida</span>
                  </li>
                </ul>
                <div className={`mt-2 pt-3 border-t ${isDark ? "border-white/5" : "border-zinc-200"}`}>
                  <p className="text-xs text-zinc-500">
                    Se desativado, os pedidos <strong>não</strong> irão para o painel de produção e você <strong>não terá</strong> a informação de tempo de preparo nas comandas.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setUsaKds(true)}
                  className={cardSelectClass(usaKds === true)}
                >
                  <ChefHat className="h-8 w-8" />
                  <span className="text-base font-bold">Sim, uso!</span>
                  <span className="text-xs text-zinc-500">Pedidos vão para o painel de produção</span>
                </button>
                <button
                  type="button"
                  onClick={() => setUsaKds(false)}
                  className={cardSelectClass(usaKds === false)}
                >
                  <X className="h-8 w-8" />
                  <span className="text-base font-bold">Não uso</span>
                  <span className="text-xs text-zinc-500">Sem painel de produção</span>
                </button>
              </div>

              <div className="flex gap-3">
                <button onClick={goBack} className={`h-12 px-6 rounded-2xl border ${isDark ? "border-white/10 text-white hover:bg-white/5" : "border-zinc-200 bg-zinc-50 text-zinc-700 hover:bg-zinc-100 hover:border-zinc-300"} font-bold text-sm transition-all flex items-center gap-2`}>
                  <ChevronLeft className="h-4 w-4" /> Voltar
                </button>
                <button onClick={handleStep6KDS} disabled={saving || usaKds === null} className="flex-1 h-12 rounded-2xl bg-orange-500 text-white font-bold text-sm hover:bg-orange-600 disabled:opacity-50 transition-all flex items-center justify-center gap-2">
                  {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <><span>Avançar</span><ChevronRight className="h-4 w-4" /></>}
                </button>
              </div>
            </div>
          )}

          {/* ═══ STEP 7: Abrir Caixa ═══ */}
          {step === 7 && (
            <div className="space-y-6">
              <div className="text-center mb-2">
                <div className={`mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl ${isDark ? "bg-orange-500/10 border border-orange-500/20" : "bg-orange-50 border border-orange-100"}`}>
                  <Rocket className="h-8 w-8 text-orange-500" />
                </div>
                <h2 className={`text-xl font-bold ${isDark ? "text-white" : "text-zinc-900"}`}>Abrir primeiro caixa</h2>
                <p className="mt-1 text-sm text-zinc-500">Para registrar vendas, seu caixa precisa estar aberto.</p>
              </div>

              <div>
                <label className={labelClass}>Valor inicial em caixa</label>
                <CurrencyInput value={valorCaixa} onChange={setValorCaixa} className="h-12 rounded-2xl" />
                <p className="text-[10px] text-zinc-500 mt-1">Pode ser R$ 0,00 se não tiver troco.</p>
              </div>

              <div className="flex gap-3">
                <button onClick={goBack} className={`h-12 px-6 rounded-2xl border ${isDark ? "border-white/10 text-white hover:bg-white/5" : "border-zinc-200 bg-zinc-50 text-zinc-700 hover:bg-zinc-100 hover:border-zinc-300"} font-bold text-sm transition-all flex items-center gap-2`}>
                  <ChevronLeft className="h-4 w-4" /> Voltar
                </button>
                <button onClick={handleStep7} disabled={saving} className="flex-1 h-12 rounded-2xl bg-orange-500 text-white font-bold text-sm hover:bg-orange-600 disabled:opacity-50 transition-all flex items-center justify-center gap-2">
                  {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : "Abrir caixa e concluir"}
                </button>
              </div>
              <button onClick={handleSkipStep7} className={`w-full h-9 rounded-xl ${isDark ? "text-zinc-500 hover:text-zinc-300" : "text-zinc-400 hover:text-zinc-600"} text-xs font-medium transition-all`}>
                Pular etapa →
              </button>
            </div>
          )}

          {/* ═══ STEP 8: Conclusão ═══ */}
          {step === 8 && (
            <div className="space-y-6 text-center pt-8">
              <div className={`mx-auto flex h-24 w-24 items-center justify-center rounded-full ${isDark ? "bg-orange-500/10" : "bg-orange-50"}`}>
                <PartyPopper className="h-12 w-12 text-orange-500" />
              </div>
              <div>
                <h2 className={`text-2xl font-bold ${isDark ? "text-white" : "text-zinc-900"}`}>Tudo pronto!</h2>
                <p className={`mt-2 text-sm leading-relaxed ${isDark ? "text-zinc-400" : "text-zinc-500"}`}>
                  Seu estabelecimento está configurado e pronto para operar.
                </p>
              </div>

              <div className={`rounded-2xl border ${isDark ? "bg-white/5 border-white/5" : "bg-zinc-50 border-zinc-200"} p-4 space-y-2 text-left`}>
                <div className="flex items-center justify-between">
                  <span className={`text-sm ${isDark ? "text-zinc-400" : "text-zinc-500"}`}>Categorias criadas</span>
                  <span className="text-sm font-bold text-orange-500">{summary.categorias}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className={`text-sm ${isDark ? "text-zinc-400" : "text-zinc-500"}`}>Produtos criados</span>
                  <span className="text-sm font-bold text-orange-500">{summary.produtos}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className={`text-sm ${isDark ? "text-zinc-400" : "text-zinc-500"}`}>Caixa</span>
                  <span className={`text-sm font-bold ${summary.caixaAberto ? "text-orange-500" : "text-zinc-400"}`}>
                    {summary.caixaAberto ? "Aberto ✓" : "Não aberto"}
                  </span>
                </div>
              </div>

              <button onClick={handleComplete} disabled={saving} className="w-full h-12 rounded-2xl bg-orange-500 text-white font-bold text-sm hover:bg-orange-600 disabled:opacity-50 transition-all">
                {saving ? <Loader2 className="h-4 w-4 animate-spin mx-auto" /> : "Ir para o sistema"}
              </button>
            </div>
          )}

        </div>
      </div>
    </div>
  );
}
