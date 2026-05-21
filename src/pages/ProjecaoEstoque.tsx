import { useState, useEffect, useCallback } from "react";
import PremiumLoader from "@/components/PremiumLoader";
import { useAuth } from "@/hooks/useAuth";
import { Navigate, Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import {
  Tooltip, TooltipContent, TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  Collapsible, CollapsibleContent, CollapsibleTrigger,
} from "@/components/ui/collapsible";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  ArrowLeft, RefreshCw, TrendingUp, DollarSign, Package,
  AlertTriangle, BarChart3, Receipt, Info, ChevronDown, ChevronRight, Eye, Users, User, Search,
} from "lucide-react";
import { toast } from "sonner";
import { formatBRL } from "@/utils/format";

const fmt = formatBRL;

// ── types ──────────────────────────────────────────────────
type ProdutoProjecao = {
  produto_id: string;
  nome: string;
  preco_venda: number;
  preco_custo: number;
  quantidade_max: number;
  insumo_limitante: string | null;
  faturamento_potencial: number;
  custo_total: number;
  lucro_bruto: number;
  tipo: "ficha_tecnica" | "estoque_fixo";
};

type ProdutoMix = {
  produto_id: string;
  nome: string;
  preco_venda: number;
  preco_custo: number;
  quantidade_mix: number;
  faturamento: number;
  custo: number;
  lucro_bruto: number;
};

type TotaisProjecao = {
  faturamento_total: number;
  custo_total: number;
  lucro_bruto: number;
  imposto_estimado: number;
  lucro_liquido: number;
};

type TotaisMix = TotaisProjecao & { total_unidades: number };

type ConfigImposto = {
  tipo: string | null;
  percentual: number | null;
  valor_das: number | null;
};

type ProjecaoResult = {
  produtos: ProdutoProjecao[];
  totais: TotaisProjecao;
  config_imposto: ConfigImposto;
};

type MixResult = {
  produtos: ProdutoMix[];
  totais: TotaisMix;
  gargalo_insumo: string | null;
};

type Modo = "individual" | "mix";

// ── Design System (themed) ────────────────────────────────────────────────
import { CardOS, ButtonOS, BadgeOS } from "@/utils/themeDesignSystem";

// ── Sub-components ─────────────────────────────────────────────────────────

function ModoToggle({ modo, onChange }: { modo: Modo; onChange: (m: Modo) => void }) {
  return (
    <div className="flex bg-muted rounded-full p-1 gap-1">
      <button
        onClick={() => onChange("individual")}
        className={`flex items-center gap-2 px-4 py-2 rounded-full text-xs font-bold transition-all ${
          modo === "individual" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"
        }`}
      >
        <User className="h-3.5 w-3.5" /> Individual
      </button>
      <button
        onClick={() => onChange("mix")}
        className={`flex items-center gap-2 px-4 py-2 rounded-full text-xs font-bold transition-all ${
          modo === "mix" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"
        }`}
      >
        <Users className="h-3.5 w-3.5" /> Mix Real
      </button>
    </div>
  );
}

function ExplicacaoHeader({ modo }: { modo: Modo }) {
  const [open, setOpen] = useState(false);
  return (
    <Collapsible open={open} onOpenChange={setOpen}>
      <CollapsibleTrigger asChild>
        <button className="w-full flex items-center gap-3 text-left hover:bg-accent/50 transition-colors rounded-2xl px-4 py-3">
          <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
            <Info className="h-4 w-4 text-primary" />
          </div>
          <span className="text-sm font-medium text-muted-foreground flex-1">Como esta projeção é calculada?</span>
          {open ? <ChevronDown className="h-4 w-4 text-muted-foreground" /> : <ChevronRight className="h-4 w-4 text-muted-foreground" />}
        </button>
      </CollapsibleTrigger>
      <CollapsibleContent>
        <div className="px-4 pb-4 pt-1 space-y-3 text-sm text-muted-foreground">
          {modo === "individual" ? (
            <>
              <p>Cada produto é calculado <strong className="text-foreground">isoladamente</strong> — como se 100% do estoque fosse destinado apenas a ele.</p>
              <div className="space-y-2 text-xs">
                <p><span className="text-primary font-bold">Atenção:</span> Os totais somam os máximos individuais. Se produtos compartilham insumos, os totais são <strong className="text-foreground">superestimados</strong>.</p>
                <p><span className="text-primary font-bold">Dica:</span> Para ver quanto realmente dá pra produzir com estoque compartilhado, use o modo <strong className="text-foreground">Mix Real</strong>.</p>
              </div>
            </>
          ) : (
            <>
              <p>Distribui a produção de forma <strong className="text-foreground">igualitária</strong> entre todos os produtos, respeitando que insumos compartilhados não podem ser contados duas vezes.</p>
              <div className="space-y-2 text-xs">
                <p><span className="text-primary font-bold">1.</span> Calcula quantas unidades de <strong className="text-foreground">cada produto</strong> podem ser feitas simultaneamente.</p>
                <p><span className="text-primary font-bold">2.</span> O insumo que esgota primeiro (gargalo) define o limite de todas.</p>
                <p><span className="text-primary font-bold">3.</span> Nenhum insumo é contado duas vezes — resultado matematicamente correto.</p>
              </div>
            </>
          )}
        </div>
      </CollapsibleContent>
    </Collapsible>
  );
}

function ProdutoCard({ p, hasUncontrolled }: { p: ProdutoProjecao; hasUncontrolled: boolean }) {
  return (
    <CardOS>
      <div className="flex items-start justify-between gap-2 mb-4">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1">
            <span className="inline-block w-2 h-2 rounded-full shrink-0 bg-primary" />
            <Tooltip>
              <TooltipTrigger asChild>
                <p className="font-bold text-foreground text-sm truncate cursor-default">{p.nome}</p>
              </TooltipTrigger>
              <TooltipContent side="top"><p className="text-xs">{p.nome}</p></TooltipContent>
            </Tooltip>
            {hasUncontrolled && (
              <Tooltip>
                <TooltipTrigger asChild>
                  <Eye className="h-3.5 w-3.5 text-amber-400 shrink-0 cursor-help" />
                </TooltipTrigger>
                <TooltipContent side="top" className="max-w-xs">
                  <p className="text-xs">Usa insumos sem controle de estoque — capacidade pode estar superestimada.</p>
                </TooltipContent>
              </Tooltip>
            )}
          </div>
          <BadgeOS variant="success" className="text-[9px]">
            Ficha técnica
          </BadgeOS>
        </div>
        <div className="text-right shrink-0">
          <p className="text-2xl font-extrabold text-foreground tracking-tight">{p.quantidade_max.toFixed(0)}</p>
          <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">un. máx.</p>
        </div>
      </div>

      {p.insumo_limitante && (
        <div className="flex items-center gap-2 text-xs bg-amber-500/10 border border-amber-500/20 rounded-xl px-3 py-2 mb-4">
          <AlertTriangle className="h-3 w-3 text-amber-400 shrink-0" />
          <span className="text-muted-foreground">Limitado por: <span className="text-amber-400 font-bold">{p.insumo_limitante}</span></span>
        </div>
      )}

      <div className="text-[11px] text-muted-foreground mb-3 italic">Considerando 100% do estoque para este produto</div>

      <div className="space-y-3 pt-4 border-t border-border">
        <div className="flex items-center justify-between">
          <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">Faturamento</p>
          <p className="text-sm font-extrabold text-foreground whitespace-nowrap">{fmt(p.faturamento_potencial)}</p>
        </div>
        <div className="flex items-center justify-between">
          <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">Custo</p>
          <p className="text-sm font-bold text-muted-foreground whitespace-nowrap">{fmt(p.custo_total)}</p>
        </div>
        <div className="flex items-center justify-between">
          <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">Lucro bruto</p>
          <p className={`text-sm font-extrabold whitespace-nowrap ${p.lucro_bruto >= 0 ? "text-primary" : "text-red-400"}`}>{fmt(p.lucro_bruto)}</p>
        </div>
      </div>

      <div className="flex gap-3 text-[11px] text-muted-foreground mt-3 pt-3 border-t border-border">
        <span>Venda: {fmt(p.preco_venda)}</span>
        <span>·</span>
        <span>Custo un.: {fmt(p.preco_custo)}</span>
      </div>
    </CardOS>
  );
}

function MixProdutoCard({ p }: { p: ProdutoMix }) {
  return (
    <CardOS>
      <div className="flex items-start justify-between gap-2 mb-4">
        <div className="flex-1 min-w-0">
          <Tooltip>
            <TooltipTrigger asChild>
              <p className="font-bold text-foreground text-sm truncate cursor-default">{p.nome}</p>
            </TooltipTrigger>
            <TooltipContent side="top"><p className="text-xs">{p.nome}</p></TooltipContent>
          </Tooltip>
        </div>
        <div className="text-right shrink-0">
          <p className="text-2xl font-extrabold text-primary tracking-tight">{p.quantidade_mix.toFixed(0)}</p>
          <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">unidades</p>
        </div>
      </div>

      <div className="space-y-3 pt-4 border-t border-border">
        <div className="flex items-center justify-between">
          <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">Faturamento</p>
          <p className="text-sm font-extrabold text-foreground whitespace-nowrap">{fmt(p.faturamento)}</p>
        </div>
        <div className="flex items-center justify-between">
          <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">Custo</p>
          <p className="text-sm font-bold text-muted-foreground whitespace-nowrap">{fmt(p.custo)}</p>
        </div>
        <div className="flex items-center justify-between">
          <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">Lucro bruto</p>
          <p className={`text-sm font-extrabold whitespace-nowrap ${p.lucro_bruto >= 0 ? "text-primary" : "text-red-400"}`}>{fmt(p.lucro_bruto)}</p>
        </div>
      </div>
    </CardOS>
  );
}

// ── Main ───────────────────────────────────────────────────────────────────
export default function ProjecaoEstoque() {
  const { usuario, loading } = useAuth();
  const [modo, setModo] = useState<Modo>("mix");
  const [isLoading, setIsLoading] = useState(false);
  const [projecao, setProjecao] = useState<ProjecaoResult | null>(null);
  const [mixResult, setMixResult] = useState<MixResult | null>(null);
  const [insumoFlags, setInsumoFlags] = useState<Record<string, boolean>>({});
  const [selectedProductId, setSelectedProductId] = useState<string | null>(null);

  const fetchIndividual = useCallback(async () => {
    const { data, error } = await supabase.rpc("get_projecao_por_estoque");
    if (error) throw error;
    const result = data as any;
    if (result?.erro) { toast.error(result.erro); return; }

    const produtos: ProdutoProjecao[] = ((result?.produtos as any[]) ?? [])
      .map((p: any) => ({
        produto_id: p.produto_id,
        nome: p.nome,
        preco_venda: Number(p.preco_venda ?? 0),
        preco_custo: Number(p.preco_custo ?? 0),
        quantidade_max: Number(p.quantidade_max ?? 0),
        insumo_limitante: p.insumo_limitante ?? null,
        faturamento_potencial: Number(p.faturamento_potencial ?? 0),
        custo_total: Number(p.custo_total ?? 0),
        lucro_bruto: Number(p.lucro_bruto ?? 0),
        tipo: (p.tipo === "estoque_fixo" ? "estoque_fixo" : "ficha_tecnica") as any,
      }))
      .sort((a, b) => b.faturamento_potencial - a.faturamento_potencial);

    const totaisRaw = result?.totais ?? {};
    const totais: TotaisProjecao = {
      faturamento_total: Number(totaisRaw.faturamento_total ?? 0),
      custo_total: Number(totaisRaw.custo_total ?? 0),
      lucro_bruto: Number(totaisRaw.lucro_bruto ?? 0),
      imposto_estimado: Number(totaisRaw.imposto_estimado ?? 0),
      lucro_liquido: Number(totaisRaw.lucro_liquido ?? 0),
    };

    const cfgRaw = result?.config_imposto ?? {};
    const config_imposto: ConfigImposto = {
      tipo: cfgRaw.tipo ?? null,
      percentual: cfgRaw.percentual != null ? Number(cfgRaw.percentual) : null,
      valor_das: cfgRaw.valor_das != null ? Number(cfgRaw.valor_das) : null,
    };

    setProjecao({ produtos, totais, config_imposto });

    // flags for uncontrolled insumos
    const fichaIds = produtos.filter(p => p.tipo === "ficha_tecnica").map(p => p.produto_id);
    if (fichaIds.length > 0) {
      const { data: piData } = await supabase
        .from("produto_insumos")
        .select("produto_id, insumo_id, insumos!inner(controla_estoque)")
        .in("produto_id", fichaIds);
      const flags: Record<string, boolean> = {};
      ((piData as any[]) ?? []).forEach((row: any) => {
        if (row.insumos?.controla_estoque === false) flags[row.produto_id] = true;
      });
      setInsumoFlags(flags);
    }
  }, []);

  const fetchMix = useCallback(async () => {
    const { data, error } = await supabase.rpc("get_projecao_mix_estoque");
    if (error) throw error;
    const result = data as any;
    if (result?.erro) { toast.error(result.erro); return; }

    const produtos: ProdutoMix[] = ((result?.produtos as any[]) ?? []).map((p: any) => ({
      produto_id: p.produto_id,
      nome: p.nome,
      preco_venda: Number(p.preco_venda ?? 0),
      preco_custo: Number(p.preco_custo ?? 0),
      quantidade_mix: Number(p.quantidade_mix ?? 0),
      faturamento: Number(p.faturamento ?? 0),
      custo: Number(p.custo ?? 0),
      lucro_bruto: Number(p.lucro_bruto ?? 0),
    }));

    const totaisRaw = result?.totais ?? {};
    setMixResult({
      produtos,
      totais: {
        faturamento_total: Number(totaisRaw.faturamento_total ?? 0),
        custo_total: Number(totaisRaw.custo_total ?? 0),
        lucro_bruto: Number(totaisRaw.lucro_bruto ?? 0),
        imposto_estimado: Number(totaisRaw.imposto_estimado ?? 0),
        lucro_liquido: Number(totaisRaw.lucro_liquido ?? 0),
        total_unidades: Number(totaisRaw.total_unidades ?? 0),
      },
      gargalo_insumo: result?.gargalo_insumo ?? null,
    });
  }, []);

  const fetchAll = useCallback(async () => {
    setIsLoading(true);
    try {
      await Promise.all([fetchIndividual(), fetchMix()]);
    } catch (err: any) {
      toast.error(err.message ?? "Erro ao calcular projeção.");
    } finally {
      setIsLoading(false);
    }
  }, [fetchIndividual, fetchMix]);

  useEffect(() => { fetchAll(); }, [fetchAll]);

  // ProtectedRoute handles auth loading
  if (!usuario) return <Navigate to="/login" replace />;

  const selectedProduct = modo === "individual" && selectedProductId
    ? (projecao?.produtos ?? []).find(p => p.produto_id === selectedProductId) ?? null
    : null;

  const currentTotais = modo === "individual"
    ? (selectedProduct
      ? {
          faturamento_total: selectedProduct.faturamento_potencial,
          custo_total: selectedProduct.custo_total,
          lucro_bruto: selectedProduct.lucro_bruto,
          imposto_estimado: projecao?.config_imposto?.tipo === "percentual"
            ? selectedProduct.faturamento_potencial * (Number(projecao?.config_imposto?.percentual ?? 0) / 100)
            : projecao?.config_imposto?.tipo === "fixo"
              ? Number(projecao?.config_imposto?.valor_das ?? 0)
              : 0,
          lucro_liquido: selectedProduct.lucro_bruto - (
            projecao?.config_imposto?.tipo === "percentual"
              ? selectedProduct.faturamento_potencial * (Number(projecao?.config_imposto?.percentual ?? 0) / 100)
              : projecao?.config_imposto?.tipo === "fixo"
                ? Number(projecao?.config_imposto?.valor_das ?? 0)
                : 0
          ),
        }
      : null)
    : mixResult?.totais ?? null;
  const hasData = modo === "individual" ? (projecao?.produtos?.length ?? 0) > 0 : (mixResult?.produtos?.length ?? 0) > 0;

  return (
    <div className="min-h-full bg-background text-foreground font-sans selection:bg-primary/30 selection:text-primary pb-20">

      {/* Header */}
      <header className="border-b border-border bg-background/80 backdrop-blur-md sticky top-0 z-10 px-6 py-4 flex items-center gap-4">
        <Link to="/relatorios">
          <ButtonOS variant="outline" size="icon" className="h-10 w-10 shrink-0 rounded-xl">
            <ArrowLeft className="h-5 w-5" />
          </ButtonOS>
        </Link>
        <div className="flex-1 min-w-0">
          <h1 className="text-xl font-bold text-foreground tracking-tight flex items-center gap-2">
            Projeção por Estoque
            {isLoading && <RefreshCw className="h-4 w-4 animate-spin text-primary" />}
          </h1>
          <p className="text-xs font-medium text-muted-foreground uppercase tracking-widest mt-0.5">Potencial de faturamento</p>
        </div>
        <ButtonOS variant="ghost" size="icon" onClick={fetchAll} disabled={isLoading} className="rounded-xl bg-muted">
          <RefreshCw className="h-5 w-5" />
        </ButtonOS>
      </header>

      <main className="max-w-6xl mx-auto p-6 space-y-6">

        {/* Toggle */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <ModoToggle modo={modo} onChange={setModo} />
          <p className="text-xs text-muted-foreground">
            {modo === "individual"
              ? "Cada produto calcula como se tivesse 100% do estoque"
              : "Distribuição igualitária respeitando estoque compartilhado"}
          </p>
        </div>

        {/* Individual mode: product selector */}
        {modo === "individual" && (
          <>
            {!hasData ? (
              <CardOS>
                <div className="py-8 text-center space-y-3">
                  <AlertTriangle className="h-8 w-8 mx-auto text-muted-foreground" />
                  <p className="text-sm font-bold text-foreground">Nenhum produto com ficha técnica</p>
                  <p className="text-xs text-muted-foreground max-w-xs mx-auto">Configure a ficha técnica dos seus produtos no Cardápio para ver a projeção por estoque.</p>
                  <Link to="/cardapio"><ButtonOS variant="outline" size="sm" className="mt-2">Ir para Cardápio</ButtonOS></Link>
                </div>
              </CardOS>
            ) : (
              <>
                <CardOS>
                  <div className="flex items-center gap-3 mb-4">
                    <Search className="h-5 w-5 text-primary" />
                    <h3 className="text-foreground font-extrabold text-lg tracking-tight">Escolha um produto</h3>
                  </div>
                  <p className="text-xs text-muted-foreground mb-4">Selecione um produto para ver quantas unidades você consegue produzir com o estoque atual (considerando 100% do estoque para este produto).</p>
                  <Select value={selectedProductId ?? ""} onValueChange={(v) => setSelectedProductId(v)}>
                    <SelectTrigger className="bg-background border-border text-foreground rounded-xl h-12">
                      <SelectValue placeholder="Selecione um produto..." />
                    </SelectTrigger>
                    <SelectContent className="bg-popover border-border">
                      {(projecao?.produtos ?? []).map(p => (
                        <SelectItem key={p.produto_id} value={p.produto_id}>
                          <div className="flex items-center gap-2">
                            <span className={`inline-block w-2 h-2 rounded-full shrink-0 ${p.tipo === "ficha_tecnica" ? "bg-primary" : "bg-muted-foreground"}`} />
                            {p.nome}
                            <span className="text-muted-foreground text-xs ml-1">({p.quantidade_max.toFixed(0)} un.)</span>
                          </div>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </CardOS>

                <ExplicacaoHeader modo={modo} />

                {selectedProduct && currentTotais && (
                  <>
                    {/* KPIs for selected product */}
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                      <CardOS variant="orange" className="justify-between min-h-[180px]">
                        <div className="flex justify-between items-start mb-4">
                          <div className="w-10 h-10 rounded-full border border-black/10 flex items-center justify-center bg-black/5">
                            <TrendingUp className="h-5 w-5 opacity-80" />
                          </div>
                          <BadgeOS className="bg-black/10 text-zinc-950 border-0">Individual</BadgeOS>
                        </div>
                        <div>
                          <p className="text-[10px] font-bold opacity-70 uppercase tracking-widest mb-1">Produção Máxima</p>
                          <h2 className="font-extrabold tracking-tighter leading-none" style={{ fontSize: "clamp(2rem, 8vw, 4rem)" }}>
                            {selectedProduct.quantidade_max.toFixed(0)} <span className="text-lg opacity-60">unidades</span>
                          </h2>
                          <p className="text-sm font-bold opacity-70 mt-2">Faturamento: {fmt(currentTotais.faturamento_total)}</p>
                        </div>
                      </CardOS>

                      <CardOS className="justify-between">
                        <div className="flex justify-between items-start mb-4">
                          <div className="w-10 h-10 bg-primary/10 rounded-full flex items-center justify-center border border-primary/20">
                            <DollarSign className="h-5 w-5 text-primary" />
                          </div>
                          <BadgeOS variant={currentTotais.lucro_liquido >= 0 ? "success" : "danger"}>Resultado</BadgeOS>
                        </div>
                        <div>
                          <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest mb-1">Lucro Líquido</p>
                          <h2 className={`font-extrabold tracking-tight whitespace-nowrap ${currentTotais.lucro_liquido >= 0 ? "text-foreground" : "text-red-400"}`} style={{ fontSize: "clamp(1.5rem, 5vw, 3rem)" }}>
                            {fmt(currentTotais.lucro_liquido)}
                          </h2>
                        </div>
                        <div className="grid grid-cols-3 gap-3 pt-4 mt-4 border-t border-border">
                          <div>
                            <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest mb-0.5">Lucro Bruto</p>
                            <p className={`text-sm font-extrabold whitespace-nowrap ${currentTotais.lucro_bruto >= 0 ? "text-primary" : "text-red-400"}`}>{fmt(currentTotais.lucro_bruto)}</p>
                          </div>
                          <div>
                            <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest mb-0.5">Custo</p>
                            <p className="text-sm font-bold text-muted-foreground whitespace-nowrap">{fmt(currentTotais.custo_total)}</p>
                          </div>
                          <div>
                            <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest mb-0.5">Imposto</p>
                            <p className="text-sm font-bold text-red-400/80 whitespace-nowrap">{fmt(currentTotais.imposto_estimado)}</p>
                          </div>
                        </div>
                      </CardOS>
                    </div>

                    {/* Limiting ingredient */}
                    {selectedProduct.tipo === "ficha_tecnica" && selectedProduct.insumo_limitante && (
                      <div className="rounded-2xl border border-amber-500/20 bg-amber-500/5 p-5 flex items-start gap-4">
                        <div className="w-10 h-10 bg-amber-500/10 rounded-full flex items-center justify-center shrink-0">
                          <AlertTriangle className="h-5 w-5 text-amber-400" />
                        </div>
                        <div>
                         <p className="font-bold text-foreground text-sm mb-1">Insumo limitante</p>
                         <p className="text-sm text-muted-foreground">
                            O insumo <span className="text-amber-400 font-bold">{selectedProduct.insumo_limitante}</span> é o que limita a produção a{" "}
                            <span className="text-foreground font-bold">{selectedProduct.quantidade_max.toFixed(0)} unidades</span>.
                          </p>
                        </div>
                      </div>
                    )}

                    {/* Product detail card */}
                    <ProdutoCard p={selectedProduct} hasUncontrolled={!!insumoFlags[selectedProduct.produto_id]} />
                  </>
                )}

                {!selectedProduct && (
                  <CardOS>
                    <div className="py-8 text-center space-y-3">
                      <Package className="h-8 w-8 mx-auto text-muted-foreground" />
                      <p className="text-sm font-bold text-foreground">Selecione um produto acima</p>
                      <p className="text-xs text-muted-foreground max-w-xs mx-auto">Escolha um produto para ver a projeção de produção máxima com o estoque atual.</p>
                    </div>
                  </CardOS>
                )}
              </>
            )}
          </>
        )}

        {/* Mix mode */}
        {modo === "mix" && !isLoading && (
          <>
            {(mixResult?.produtos?.length ?? 0) === 0 ? (
              <CardOS>
                <div className="py-8 text-center space-y-3">
                  <AlertTriangle className="h-8 w-8 mx-auto text-muted-foreground" />
                  <p className="text-sm font-bold text-foreground">Nenhum produto com ficha técnica</p>
                  <p className="text-xs text-muted-foreground max-w-xs mx-auto">Configure a ficha técnica dos seus produtos no Cardápio para ver a simulação de mix.</p>
                  <Link to="/cardapio"><ButtonOS variant="outline" size="sm" className="mt-2">Ir para Cardápio</ButtonOS></Link>
                </div>
              </CardOS>
            ) : currentTotais && (
              <>
                <ExplicacaoHeader modo={modo} />

                {/* Bento Grid KPIs */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  <CardOS variant="orange" className="justify-between min-h-[180px]">
                    <div className="flex justify-between items-start mb-4">
                      <div className="w-10 h-10 rounded-full border border-black/10 flex items-center justify-center bg-black/5">
                        <TrendingUp className="h-5 w-5 opacity-80" />
                      </div>
                      <BadgeOS className="bg-black/10 text-zinc-950 border-0">Mix Real</BadgeOS>
                    </div>
                    <div>
                      <p className="text-[10px] font-bold opacity-70 uppercase tracking-widest mb-1">Faturamento Potencial</p>
                      <h2 className="font-extrabold tracking-tighter leading-none whitespace-nowrap" style={{ fontSize: "clamp(1.5rem, 6vw, 3.5rem)" }}>
                        {fmt(currentTotais.faturamento_total)}
                      </h2>
                      {mixResult && (
                        <p className="text-sm font-bold opacity-70 mt-2">
                          {mixResult.totais.total_unidades.toFixed(0)} unidades totais
                        </p>
                      )}
                    </div>
                  </CardOS>

                  <CardOS className="justify-between">
                    <div className="flex justify-between items-start mb-4">
                      <div className="w-10 h-10 bg-primary/10 rounded-full flex items-center justify-center border border-primary/20">
                        <DollarSign className="h-5 w-5 text-primary" />
                      </div>
                      <BadgeOS variant={currentTotais.lucro_liquido >= 0 ? "success" : "danger"}>Resultado</BadgeOS>
                    </div>
                    <div>
                      <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest mb-1">Lucro Líquido</p>
                      <h2 className={`font-extrabold tracking-tight whitespace-nowrap ${currentTotais.lucro_liquido >= 0 ? "text-foreground" : "text-red-400"}`} style={{ fontSize: "clamp(1.5rem, 5vw, 3rem)" }}>
                        {fmt(currentTotais.lucro_liquido)}
                      </h2>
                    </div>
                    <div className="grid grid-cols-3 gap-3 pt-4 mt-4 border-t border-border">
                      <div>
                        <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest mb-0.5">Lucro Bruto</p>
                        <p className={`text-sm font-extrabold whitespace-nowrap ${currentTotais.lucro_bruto >= 0 ? "text-primary" : "text-red-400"}`}>{fmt(currentTotais.lucro_bruto)}</p>
                      </div>
                      <div>
                        <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest mb-0.5">Custo</p>
                        <p className="text-sm font-bold text-muted-foreground whitespace-nowrap">{fmt(currentTotais.custo_total)}</p>
                      </div>
                      <div>
                        <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest mb-0.5">Imposto</p>
                        <p className="text-sm font-bold text-red-400/80 whitespace-nowrap">{fmt(currentTotais.imposto_estimado)}</p>
                      </div>
                    </div>
                  </CardOS>
                </div>

                {/* Gargalo banner */}
                {mixResult?.gargalo_insumo && (
                  <div className="rounded-2xl border border-amber-500/20 bg-amber-500/5 p-5 flex items-start gap-4">
                    <div className="w-10 h-10 bg-amber-500/10 rounded-full flex items-center justify-center shrink-0">
                      <AlertTriangle className="h-5 w-5 text-amber-400" />
                    </div>
                    <div>
                      <p className="font-bold text-foreground text-sm mb-1">Gargalo de produção</p>
                      <p className="text-sm text-muted-foreground">
                        O insumo <span className="text-amber-400 font-bold">{mixResult.gargalo_insumo}</span> esgota primeiro e limita a produção total a{" "}
                        <span className="text-foreground font-bold">{(mixResult.totais.total_unidades / Math.max(mixResult.produtos.length, 1)).toFixed(0)} unidades</span> de cada produto.
                      </p>
                    </div>
                  </div>
                )}

                {/* Mix product grid */}
                <div className="flex items-center gap-3">
                  <BarChart3 className="h-5 w-5 text-primary" />
                  <h3 className="text-foreground font-extrabold text-lg tracking-tight">Distribuição do Mix</h3>
                  <BadgeOS>{mixResult?.produtos?.length ?? 0}</BadgeOS>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {(mixResult?.produtos ?? []).map(p => (
                    <MixProdutoCard key={p.produto_id} p={p} />
                  ))}
                </div>
              </>
            )}
          </>
        )}

        {/* Aviso imposto */}
        {projecao && !projecao.config_imposto.tipo && (
          <div className="rounded-2xl border border-amber-500/20 bg-amber-500/5 p-4 flex items-start gap-3">
            <AlertTriangle className="h-4 w-4 text-amber-400 shrink-0 mt-0.5" />
            <div className="text-sm">
              <span className="font-bold text-foreground">Imposto não configurado.</span>{" "}
              <span className="text-muted-foreground">Configure em{" "}
                <Link to="/gastos-financeiros" className="underline text-primary font-bold">Gestão de Gastos → Imposto</Link>{" "}para calcular o lucro líquido corretamente.</span>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
