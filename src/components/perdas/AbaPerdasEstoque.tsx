import { useState } from "react";
import { getDataBrasilia } from "@/utils/dataBrasilia";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "sonner";
import {
  Plus, AlertTriangle, Package, FlaskConical, Boxes, X,
  ArrowDownRight, Calendar, TrendingDown, FileWarning, ChevronDown, ChevronUp,
} from "lucide-react";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { formatBRL } from "@/utils/format";
import { CardOS, ButtonOS, InputOS, LabelOS, BadgeOS, ModalOS } from "@/utils/themeDesignSystem";

const fmt = formatBRL;

// ── Types ──
type Perda = {
  id: string;
  created_at: string;
  tipo_perda: string;
  produto_id: string | null;
  insumo_id: string | null;
  preparo_id: string | null;
  quantidade: number;
  valor_total_custo: number;
  valor_unitario_base: number;
  motivo: string | null;
  observacao: string | null;
  responsavel: string | null;
  nome_item?: string;
};

type Produto = { id: string; nome: string; preco_custo: number; modo_custo: string };
type Insumo = { id: string; nome: string; custo_unitario_atual: number; unidade_medida: string; estoque_atual: number };
type Preparo = { id: string; nome: string; custo_unitario_calculado: number; unidade_medida: string; estoque_atual: number };
type ProdutoInsumo = { insumo_id: string; quantidade_usada: number; insumos: { id: string; nome: string; unidade_medida: string; custo_unitario_atual: number; estoque_atual: number } };

const TIPO_PERDA_OPTIONS = [
  { value: "validade", label: "Validade", icon: Calendar },
  { value: "producao", label: "Produção", icon: FlaskConical },
  { value: "manual", label: "Manual / Outros", icon: FileWarning },
];

const TIPO_ITEM_OPTIONS = [
  { value: "produto", label: "Produto", icon: Package },
  { value: "insumo", label: "Insumo", icon: Boxes },
  { value: "preparo", label: "Preparo", icon: FlaskConical },
];

function tipoBadgeVariant(tipo: string): "danger" | "warning" | "default" {
  if (tipo === "validade") return "danger";
  if (tipo === "producao") return "warning";
  return "default";
}

function tipoLabel(tipo: string) {
  return TIPO_PERDA_OPTIONS.find(t => t.value === tipo)?.label ?? tipo;
}

// ── Main Component ──
export function AbaPerdasEstoque() {
  const { usuario } = useAuth();
  const queryClient = useQueryClient();

  const today = format(getDataBrasilia(), "yyyy-MM-dd");
  const [filtroInicio, setFiltroInicio] = useState(() => {
    const now = getDataBrasilia();
    return format(new Date(now.getFullYear(), now.getMonth(), 1), "yyyy-MM-dd");
  });
  const [filtroFim, setFiltroFim] = useState(today);
  const [filtroTipo, setFiltroTipo] = useState("todos");
  const [filtrosAbertos, setFiltrosAbertos] = useState(false);

  const [dialogOpen, setDialogOpen] = useState(false);
  const [step, setStep] = useState(1);
  const [tipoPerda, setTipoPerda] = useState("manual");
  const [tipoItem, setTipoItem] = useState("produto");
  const [itemId, setItemId] = useState("");
  const [quantidade, setQuantidade] = useState("");
  const [unidadeInput, setUnidadeInput] = useState("");
  const [motivoPerda, setMotivoPerda] = useState("");
  const [observacaoPerda, setObservacaoPerda] = useState("");
  const [responsavelPerda, setResponsavelPerda] = useState("");
  const [expandedPerda, setExpandedPerda] = useState<string | null>(null);

  // ── Queries ──
  const { data: perdas = [], isLoading } = useQuery({
    queryKey: ["perdas-estoque", usuario?.estabelecimento_id, filtroInicio, filtroFim, filtroTipo],
    enabled: !!usuario,
    queryFn: async () => {
      let q = supabase
        .from("perdas")
        .select("*")
        .eq("estabelecimento_id", usuario!.estabelecimento_id)
        .gte("created_at", filtroInicio + "T00:00:00")
        .lte("created_at", filtroFim + "T23:59:59")
        .order("created_at", { ascending: false });
      if (filtroTipo !== "todos") q = q.eq("tipo_perda", filtroTipo);
      const { data, error } = await q;
      if (error) throw error;

      const rows = (data ?? []) as Perda[];
      const prodIds = [...new Set(rows.filter(r => r.produto_id).map(r => r.produto_id!))];
      const insumoIds = [...new Set(rows.filter(r => r.insumo_id).map(r => r.insumo_id!))];
      const preparoIds = [...new Set(rows.filter(r => r.preparo_id).map(r => r.preparo_id!))];

      const [rP, rI, rPr] = await Promise.all([
        prodIds.length > 0 ? supabase.from("produtos").select("id, nome").in("id", prodIds) : { data: [] },
        insumoIds.length > 0 ? supabase.from("insumos").select("id, nome").in("id", insumoIds) : { data: [] },
        preparoIds.length > 0 ? supabase.from("preparos").select("id, nome").in("id", preparoIds) : { data: [] },
      ]);

      const nameMap: Record<string, string> = {};
      (rP.data ?? []).forEach((p: any) => (nameMap[p.id] = p.nome));
      (rI.data ?? []).forEach((i: any) => (nameMap[i.id] = i.nome));
      (rPr.data ?? []).forEach((p: any) => (nameMap[p.id] = p.nome));

      return rows.map(r => ({
        ...r,
        nome_item: nameMap[r.produto_id ?? r.insumo_id ?? r.preparo_id ?? ""] ?? "—",
      }));
    },
  });

  const { data: produtos = [] } = useQuery({
    queryKey: ["produtos-perda", usuario?.estabelecimento_id],
    enabled: !!usuario && dialogOpen,
    queryFn: async () => {
      const { data, error } = await supabase.from("produtos").select("id, nome, preco_custo, modo_custo").eq("estabelecimento_id", usuario!.estabelecimento_id).eq("ativo", true).order("nome");
      if (error) throw error;
      return (data ?? []) as Produto[];
    },
  });

  const { data: insumos = [] } = useQuery({
    queryKey: ["insumos-perda", usuario?.estabelecimento_id],
    enabled: !!usuario && dialogOpen,
    queryFn: async () => {
      const { data, error } = await supabase.from("insumos").select("id, nome, custo_unitario_atual, unidade_medida, estoque_atual").eq("estabelecimento_id", usuario!.estabelecimento_id).order("nome");
      if (error) throw error;
      return data as Insumo[];
    },
  });

  const { data: preparos = [] } = useQuery({
    queryKey: ["preparos-perda", usuario?.estabelecimento_id],
    enabled: !!usuario && dialogOpen,
    queryFn: async () => {
      const { data, error } = await supabase.from("preparos").select("id, nome, custo_unitario_calculado, unidade_medida, estoque_atual").eq("estabelecimento_id", usuario!.estabelecimento_id).order("nome");
      if (error) throw error;
      return data as Preparo[];
    },
  });

  const selectedProduto = produtos.find(p => p.id === itemId);
  const isFichaTecnica = tipoItem === "produto" && selectedProduto && (selectedProduto.modo_custo === "insumos" || selectedProduto.modo_custo === "ficha_tecnica");
  const isManualCost = tipoItem === "produto" && selectedProduto && selectedProduto.modo_custo === "manual";

  const { data: receitaProduto = [] } = useQuery({
    queryKey: ["receita-perda", itemId],
    enabled: !!itemId && isFichaTecnica,
    queryFn: async () => {
      const { data, error } = await supabase.from("produto_insumos").select("insumo_id, quantidade_usada, insumos(id, nome, unidade_medida, custo_unitario_atual, estoque_atual)").eq("produto_id", itemId);
      if (error) throw error;
      return (data ?? []) as unknown as ProdutoInsumo[];
    },
  });

  // ── Computed ──
  const selectedInsumo = tipoItem === "insumo" ? insumos.find(i => i.id === itemId) : null;
  const selectedPreparo = tipoItem === "preparo" ? preparos.find(p => p.id === itemId) : null;
  const qtdNum = parseFloat(quantidade) || 0;

  const getQtdBase = () => {
    if (tipoItem === "insumo" && selectedInsumo) {
      const base = selectedInsumo.unidade_medida;
      if (unidadeInput === "kg" && base === "g") return qtdNum * 1000;
      if (unidadeInput === "g" && base === "kg") return qtdNum / 1000;
      if (unidadeInput === "L" && base === "ml") return qtdNum * 1000;
      if (unidadeInput === "ml" && base === "L") return qtdNum / 1000;
    }
    if (tipoItem === "preparo" && selectedPreparo) {
      const base = selectedPreparo.unidade_medida;
      if (unidadeInput === "kg" && base === "g") return qtdNum * 1000;
      if (unidadeInput === "g" && base === "kg") return qtdNum / 1000;
      if (unidadeInput === "L" && base === "ml") return qtdNum * 1000;
      if (unidadeInput === "ml" && base === "L") return qtdNum / 1000;
    }
    return qtdNum;
  };

  const getCustoEstimado = () => {
    if (tipoItem === "produto") {
      if (isFichaTecnica && receitaProduto.length > 0) {
        const custoReceita = receitaProduto.reduce((acc, r) => acc + r.quantidade_usada * r.insumos.custo_unitario_atual, 0);
        return qtdNum * custoReceita;
      }
      return qtdNum * (selectedProduto?.preco_custo ?? 0);
    }
    if (tipoItem === "insumo" && selectedInsumo) return getQtdBase() * selectedInsumo.custo_unitario_atual;
    if (tipoItem === "preparo" && selectedPreparo) return getQtdBase() * selectedPreparo.custo_unitario_calculado;
    return 0;
  };

  const custoEstimado = getCustoEstimado();

  const getUnitOptions = (baseUnit: string) => {
    const opts: string[] = [baseUnit];
    if (baseUnit === "g") opts.push("kg");
    if (baseUnit === "kg") opts.push("g");
    if (baseUnit === "ml") opts.push("L");
    if (baseUnit === "L") opts.push("ml");
    return opts;
  };

  const totalMes = perdas.reduce((acc, p) => acc + (p.valor_total_custo || 0), 0);
  const qtdTotal = perdas.reduce((acc, p) => acc + p.quantidade, 0);
  const perdasValidade = perdas.filter(p => p.tipo_perda === "validade").length;
  const perdasProducao = perdas.filter(p => p.tipo_perda === "producao").length;

  // ── Mutation ──
  const registrarMutation = useMutation({
    mutationFn: async () => {
      if (!itemId) throw new Error("Selecione um item");
      if (!qtdNum || qtdNum <= 0) throw new Error("Informe uma quantidade válida");

      const custoUnit = custoEstimado / qtdNum;
      const inserir: any = {
        estabelecimento_id: usuario!.estabelecimento_id,
        usuario_registro_id: usuario!.id,
        quantidade: tipoItem === "produto" ? qtdNum : getQtdBase(),
        tipo_perda: tipoPerda,
        motivo: motivoPerda || null,
        observacao: observacaoPerda || null,
        responsavel: responsavelPerda || null,
        valor_unitario_base: custoUnit,
        valor_total_custo: custoEstimado,
        produto_id: null, insumo_id: null, preparo_id: null,
      };

      if (tipoItem === "produto") {
        inserir.produto_id = itemId;
        if (isManualCost) {
          const { error: errMov } = await supabase.from("movimentacoes_estoque").insert({
            produto_id: itemId, tipo: "perda", quantidade: Math.round(qtdNum), usuario_id: usuario!.id,
            observacao: `Perda — ${tipoLabel(tipoPerda)}${motivoPerda ? ": " + motivoPerda : ""}`,
          });
          if (errMov) throw new Error("Erro ao debitar estoque: " + errMov.message);
        } else if (isFichaTecnica && receitaProduto.length > 0) {
          for (const r of receitaProduto) {
            const qtdDebit = r.quantidade_usada * qtdNum;
            const newEstoque = r.insumos.estoque_atual - qtdDebit;
            if (newEstoque < 0) throw new Error(`Estoque insuficiente de ${r.insumos.nome}. Disponível: ${r.insumos.estoque_atual} ${r.insumos.unidade_medida}`);
            const { error } = await supabase.from("insumos").update({ estoque_atual: newEstoque }).eq("id", r.insumo_id);
            if (error) throw new Error(`Erro ao debitar insumo ${r.insumos.nome}: ` + error.message);
          }
        }
      } else if (tipoItem === "insumo") {
        inserir.insumo_id = itemId;
        const qtdBase = getQtdBase();
        if (selectedInsumo && selectedInsumo.estoque_atual < qtdBase) throw new Error(`Estoque insuficiente. Disponível: ${selectedInsumo.estoque_atual} ${selectedInsumo.unidade_medida}`);
        const { error } = await supabase.from("insumos").update({ estoque_atual: (selectedInsumo?.estoque_atual ?? 0) - qtdBase }).eq("id", itemId);
        if (error) throw new Error("Erro ao debitar insumo: " + error.message);
      } else if (tipoItem === "preparo") {
        inserir.preparo_id = itemId;
        const qtdBase = getQtdBase();
        if (selectedPreparo && selectedPreparo.estoque_atual < qtdBase) throw new Error(`Estoque insuficiente. Disponível: ${selectedPreparo.estoque_atual} ${selectedPreparo.unidade_medida}`);
        const { error } = await supabase.from("preparos").update({ estoque_atual: (selectedPreparo?.estoque_atual ?? 0) - qtdBase }).eq("id", itemId);
        if (error) throw new Error("Erro ao debitar preparo: " + error.message);
        await supabase.from("movimentacoes_preparo").insert({
          preparo_id: itemId, tipo: "perda", quantidade: qtdBase,
          referencia: `Perda — ${tipoLabel(tipoPerda)}${motivoPerda ? ": " + motivoPerda : ""}`,
        });
      }

      const { error } = await supabase.from("perdas").insert(inserir);
      if (error) throw new Error("Erro ao registrar perda: " + error.message);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["perdas-estoque"] });
      queryClient.invalidateQueries({ queryKey: ["insumos"] });
      queryClient.invalidateQueries({ queryKey: ["preparos"] });
      queryClient.invalidateQueries({ queryKey: ["estoque-produtos"] });
      toast.success("Perda registrada com sucesso!");
      resetDialog();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const resetDialog = () => {
    setDialogOpen(false); setStep(1); setTipoPerda("manual"); setTipoItem("produto");
    setItemId(""); setQuantidade(""); setUnidadeInput(""); setMotivoPerda("");
    setObservacaoPerda(""); setResponsavelPerda("");
  };

  const openDialog = () => { resetDialog(); setDialogOpen(true); };

  const handleItemSelect = (id: string) => {
    setItemId(id); setQuantidade("");
    if (tipoItem === "insumo") {
      const ins = insumos.find(i => i.id === id);
      if (ins) setUnidadeInput(ins.unidade_medida);
    } else if (tipoItem === "preparo") {
      const prep = preparos.find(p => p.id === id);
      if (prep) setUnidadeInput(prep.unidade_medida);
    }
  };

  return (
    <div className="space-y-6">
      {/* ── Stats ── */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <CardOS className="p-5 justify-center items-center text-center border-red-500/20 bg-red-500/5">
          <p className="text-[10px] text-muted-foreground uppercase tracking-widest font-bold mb-2">Custo Total</p>
          <p className="text-2xl font-extrabold text-red-400">{fmt(totalMes)}</p>
        </CardOS>
        <CardOS className="p-5 justify-center items-center text-center">
          <p className="text-[10px] text-muted-foreground uppercase tracking-widest font-bold mb-2">Registros</p>
          <p className="text-2xl font-extrabold text-foreground">{perdas.length}</p>
        </CardOS>
        <CardOS className="p-5 justify-center items-center text-center border-amber-400/20 bg-amber-400/5">
          <p className="text-[10px] text-muted-foreground uppercase tracking-widest font-bold mb-2">Validade</p>
          <p className="text-2xl font-extrabold text-amber-400">{perdasValidade}</p>
        </CardOS>
        <CardOS className="p-5 justify-center items-center text-center">
          <p className="text-[10px] text-muted-foreground uppercase tracking-widest font-bold mb-2">Produção</p>
          <p className="text-2xl font-extrabold text-foreground">{perdasProducao}</p>
        </CardOS>
      </div>

      {/* ── Ações ── */}
      <div className="flex gap-3 justify-center">
        <ButtonOS onClick={openDialog} size="sm">
          <Plus className="h-4 w-4 mr-2" /> Registrar Perda
        </ButtonOS>
        <ButtonOS
          variant={filtrosAbertos ? "default" : "outline"}
          size="sm"
          onClick={() => setFiltrosAbertos(!filtrosAbertos)}
        >
          {filtrosAbertos ? "Fechar Filtros" : "Filtros"}
        </ButtonOS>
      </div>

      {/* ── Filtros colapsáveis ── */}
      {filtrosAbertos && (
        <CardOS className="p-5 space-y-4">
          <div className="flex flex-col sm:flex-row gap-3 items-center justify-center w-full">
            <div className="w-full sm:w-auto">
              <LabelOS>De</LabelOS>
              <InputOS type="date" value={filtroInicio} onChange={(e) => setFiltroInicio((e.target as any).value)} className="h-10 text-xs w-full" />
            </div>
            <div className="w-full sm:w-auto">
              <LabelOS>Até</LabelOS>
              <InputOS type="date" value={filtroFim} onChange={(e) => setFiltroFim((e.target as any).value)} className="h-10 text-xs w-full" />
            </div>
          </div>
          <div>
            <LabelOS>Tipo</LabelOS>
            <div className="flex flex-col sm:flex-row gap-2">
              {[{ value: "todos", label: "Todos" }, ...TIPO_PERDA_OPTIONS].map(t => (
                <button
                  key={t.value}
                  onClick={() => setFiltroTipo(t.value)}
                  className={`w-full sm:w-auto px-4 py-2.5 rounded-xl text-[10px] font-bold uppercase tracking-wider transition-all ${
                    filtroTipo === t.value
                      ? "bg-primary text-primary-foreground"
                      : "bg-background text-muted-foreground hover:text-foreground border border-border"
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>
        </CardOS>
      )}

      {/* ── Histórico ── */}
      <CardOS className="p-0 overflow-hidden">
        <div className="p-5 border-b border-border flex justify-between items-center bg-muted/30">
          <h3 className="text-foreground font-extrabold tracking-tight flex items-center gap-2">
            <TrendingDown className="h-5 w-5 text-red-400" />
            Histórico de Perdas
          </h3>
          <BadgeOS variant="danger">{perdas.length} registro{perdas.length !== 1 ? "s" : ""}</BadgeOS>
        </div>

        <div className="p-2 sm:p-4 space-y-2">
          {isLoading ? (
            <div className="py-12 flex justify-center">
              <p className="text-muted-foreground font-bold uppercase tracking-widest text-xs animate-pulse">A Carregar...</p>
            </div>
          ) : perdas.length === 0 ? (
            <div className="text-center py-12 px-4 space-y-4">
              <div className="w-16 h-16 bg-muted rounded-full flex items-center justify-center mx-auto">
                <Package className="h-8 w-8 text-muted-foreground" />
              </div>
              <p className="text-base font-extrabold text-foreground">Sem Perdas Registradas</p>
              <p className="text-xs font-medium text-muted-foreground mt-2 max-w-sm mx-auto leading-relaxed">
                Nenhuma perda foi registrada neste período.
              </p>
            </div>
          ) : (
            perdas.map((p) => (
              <div key={p.id} className="rounded-2xl border border-border bg-card hover:border-primary/30 transition-colors overflow-hidden">
                <button
                  onClick={() => setExpandedPerda(expandedPerda === p.id ? null : p.id)}
                  className="w-full flex items-center justify-between gap-4 p-4 text-left"
                >
                  <div className="flex items-center gap-3 flex-1 min-w-0">
                    <div className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 bg-muted border border-border ${
                      p.tipo_perda === "validade" ? "text-red-400" : p.tipo_perda === "producao" ? "text-amber-400" : "text-muted-foreground"
                    }`}>
                      <ArrowDownRight className="h-5 w-5" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-bold text-foreground truncate">{p.nome_item}</p>
                      <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest mt-0.5">
                        {format(new Date(p.created_at), "dd/MM/yy HH:mm", { locale: ptBR })}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <BadgeOS variant={tipoBadgeVariant(p.tipo_perda)}>{tipoLabel(p.tipo_perda)}</BadgeOS>
                    <span className="text-sm font-extrabold text-red-400">{fmt(p.valor_total_custo)}</span>
                    {expandedPerda === p.id ? <ChevronUp className="h-4 w-4 text-muted-foreground" /> : <ChevronDown className="h-4 w-4 text-muted-foreground" />}
                  </div>
                </button>
                {expandedPerda === p.id && (
                  <div className="px-4 pb-4 pt-0 border-t border-border grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div>
                      <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">Quantidade</p>
                      <p className="text-sm font-bold text-foreground mt-1">{p.quantidade}</p>
                    </div>
                    <div>
                      <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">Custo Unit.</p>
                      <p className="text-sm font-bold text-foreground mt-1">{fmt(p.valor_unitario_base)}</p>
                    </div>
                    <div>
                      <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">Motivo</p>
                      <p className="text-sm font-medium text-muted-foreground mt-1">{p.motivo || "—"}</p>
                    </div>
                    <div>
                      <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">Responsável</p>
                      <p className="text-sm font-medium text-muted-foreground mt-1">{p.responsavel || "—"}</p>
                    </div>
                    {p.observacao && (
                      <div className="col-span-full">
                        <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">Observação</p>
                        <p className="text-sm font-medium text-muted-foreground mt-1">{p.observacao}</p>
                      </div>
                    )}
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      </CardOS>

      {/* ── Modal: Registrar Perda ── */}
      <ModalOS
        open={dialogOpen}
        onClose={resetDialog}
        title={step === 1 ? "Tipo de Perda" : step === 2 ? "Selecionar Item" : "Confirmar Perda"}
        footer={
          <>
            {step > 1 && <ButtonOS variant="ghost" onClick={() => setStep(step - 1)}>Voltar</ButtonOS>}
            <ButtonOS variant="ghost" onClick={resetDialog}>Cancelar</ButtonOS>
            {step === 1 && <ButtonOS onClick={() => setStep(2)}>Próximo</ButtonOS>}
            {step === 2 && <ButtonOS onClick={() => setStep(3)} disabled={!itemId || !quantidade || qtdNum <= 0}>Próximo</ButtonOS>}
            {step === 3 && (
              <ButtonOS onClick={() => registrarMutation.mutate()} disabled={registrarMutation.isPending}>
                {registrarMutation.isPending ? "Registrando..." : "Confirmar Perda"}
              </ButtonOS>
            )}
          </>
        }
      >
        {/* Step 1 */}
        {step === 1 && (
          <div className="space-y-6">
            <div className="space-y-3">
              <LabelOS>Motivo da Perda</LabelOS>
              <div className="grid grid-cols-3 gap-2">
                {TIPO_PERDA_OPTIONS.map(t => {
                  const Icon = t.icon;
                  return (
                    <button key={t.value} onClick={() => setTipoPerda(t.value)}
                      className={`flex flex-col items-center justify-center gap-2 py-4 rounded-2xl text-xs font-bold transition-all border ${
                        tipoPerda === t.value
                          ? "bg-primary text-primary-foreground border-primary shadow-md"
                          : "text-muted-foreground hover:text-foreground hover:bg-accent border-border"
                      }`}
                    >
                      <Icon className="h-5 w-5" />
                      {t.label}
                    </button>
                  );
                })}
              </div>
            </div>
            <div className="space-y-3">
              <LabelOS>Categoria do Item</LabelOS>
              <div className="grid grid-cols-3 gap-2">
                {TIPO_ITEM_OPTIONS.map(t => {
                  const Icon = t.icon;
                  return (
                    <button key={t.value} onClick={() => { setTipoItem(t.value); setItemId(""); setQuantidade(""); }}
                      className={`flex flex-col items-center justify-center gap-2 py-4 rounded-2xl text-xs font-bold transition-all border ${
                        tipoItem === t.value
                          ? "bg-primary text-primary-foreground border-primary shadow-md"
                          : "text-muted-foreground hover:text-foreground hover:bg-accent border-border"
                      }`}
                    >
                      <Icon className="h-5 w-5" />
                      {t.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* Step 2 */}
        {step === 2 && (
          <div className="space-y-5">
            <div>
              <LabelOS>{tipoItem === "produto" ? "Produto" : tipoItem === "insumo" ? "Insumo" : "Preparo"}</LabelOS>
              <div className="max-h-48 overflow-y-auto space-y-1 rounded-2xl border border-border bg-background p-2">
                {tipoItem === "produto" && produtos.map(p => (
                  <button key={p.id} onClick={() => handleItemSelect(p.id)}
                    className={`w-full text-left px-4 py-3 rounded-xl text-sm font-bold transition-all flex justify-between items-center ${
                      itemId === p.id ? "bg-primary text-primary-foreground" : "text-foreground hover:bg-accent"
                    }`}
                  >
                    <span className="truncate">{p.nome}</span>
                    <span className={`text-[10px] uppercase tracking-widest font-bold ${itemId === p.id ? "opacity-70" : "text-muted-foreground"}`}>
                      {p.modo_custo === "manual" ? "Manual" : "Ficha"}
                    </span>
                  </button>
                ))}
                {tipoItem === "insumo" && insumos.map(i => (
                  <button key={i.id} onClick={() => handleItemSelect(i.id)}
                    className={`w-full text-left px-4 py-3 rounded-xl text-sm font-bold transition-all flex justify-between items-center ${
                      itemId === i.id ? "bg-primary text-primary-foreground" : "text-foreground hover:bg-accent"
                    }`}
                  >
                    <span className="truncate">{i.nome}</span>
                    <span className={`text-[10px] font-bold ${itemId === i.id ? "opacity-70" : "text-muted-foreground"}`}>
                      {i.estoque_atual} {i.unidade_medida}
                    </span>
                  </button>
                ))}
                {tipoItem === "preparo" && preparos.map(p => (
                  <button key={p.id} onClick={() => handleItemSelect(p.id)}
                    className={`w-full text-left px-4 py-3 rounded-xl text-sm font-bold transition-all flex justify-between items-center ${
                      itemId === p.id ? "bg-primary text-primary-foreground" : "text-foreground hover:bg-accent"
                    }`}
                  >
                    <span className="truncate">{p.nome}</span>
                    <span className={`text-[10px] font-bold ${itemId === p.id ? "opacity-70" : "text-muted-foreground"}`}>
                      {p.estoque_atual} {p.unidade_medida}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            {itemId && (
              <div className="space-y-3">
                <LabelOS>{tipoItem === "produto" ? "Quantidade de produtos perdidos" : "Quantidade perdida"}</LabelOS>
                <div className="flex gap-2">
                  <InputOS
                    type="number" min="0" step={tipoItem === "produto" ? "1" : "0.01"}
                    value={quantidade} onChange={(e) => setQuantidade((e.target as any).value)}
                    placeholder="0" className="text-xl h-14 flex-1" autoFocus
                  />
                  {(tipoItem === "insumo" || tipoItem === "preparo") && (
                    <div className="flex rounded-2xl border border-border overflow-hidden bg-background">
                      {getUnitOptions(
                        tipoItem === "insumo" ? selectedInsumo?.unidade_medida ?? "" : selectedPreparo?.unidade_medida ?? ""
                      ).map(u => (
                        <button key={u} onClick={() => setUnidadeInput(u)}
                          className={`px-4 h-14 text-xs font-bold uppercase transition-all ${
                            unidadeInput === u ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"
                          }`}
                        >
                          {u}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {isFichaTecnica && receitaProduto.length > 0 && qtdNum > 0 && (
              <div className="rounded-2xl border border-amber-400/20 bg-amber-400/5 p-4 space-y-3">
                <p className="text-[10px] font-bold text-amber-400 uppercase tracking-widest">Insumos a descontar</p>
                {receitaProduto.map(r => {
                  const debit = r.quantidade_usada * qtdNum;
                  const sufficient = r.insumos.estoque_atual >= debit;
                  return (
                    <div key={r.insumo_id} className="flex items-center justify-between text-sm">
                      <span className="font-medium text-muted-foreground">{r.insumos.nome}</span>
                      <span className={`font-bold ${sufficient ? "text-foreground" : "text-red-400"}`}>
                        -{debit.toFixed(2)} {r.insumos.unidade_medida}
                        {!sufficient && " (insuficiente)"}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}

            {itemId && qtdNum > 0 && (
              <div className="rounded-2xl border border-red-500/20 bg-red-500/5 p-4 flex items-center justify-between">
                <span className="text-[10px] font-bold text-red-400 uppercase tracking-widest">Custo estimado</span>
                <span className="text-lg font-extrabold text-red-400">{fmt(custoEstimado)}</span>
              </div>
            )}
          </div>
        )}

        {/* Step 3 */}
        {step === 3 && (
          <div className="space-y-5">
            <div className="rounded-2xl border border-border bg-muted p-4 space-y-2">
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Item</span>
                <span className="font-bold text-foreground">{
                  tipoItem === "produto" ? produtos.find(p => p.id === itemId)?.nome :
                  tipoItem === "insumo" ? insumos.find(i => i.id === itemId)?.nome :
                  preparos.find(p => p.id === itemId)?.nome
                }</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Quantidade</span>
                <span className="font-bold text-foreground">{quantidade}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Tipo de Perda</span>
                <span className="font-bold text-foreground">{tipoLabel(tipoPerda)}</span>
              </div>
              <div className="flex justify-between text-sm border-t border-border pt-2 mt-2">
                <span className="text-red-400 font-bold">Custo Total</span>
                <span className="text-red-400 font-extrabold">{fmt(custoEstimado)}</span>
              </div>
            </div>

            <div className="space-y-2">
              <LabelOS>Motivo (Opcional)</LabelOS>
              <InputOS value={motivoPerda} onChange={(e) => setMotivoPerda((e.target as any).value)} placeholder="Ex: Produto caiu no chão" />
            </div>
            <div className="space-y-2">
              <LabelOS>Responsável (Opcional)</LabelOS>
              <InputOS value={responsavelPerda} onChange={(e) => setResponsavelPerda((e.target as any).value)} placeholder="Nome do responsável" />
            </div>
            <div className="space-y-2">
              <LabelOS>Observação (Opcional)</LabelOS>
              <InputOS value={observacaoPerda} onChange={(e) => setObservacaoPerda((e.target as any).value)} placeholder="Notas adicionais" />
            </div>
          </div>
        )}
      </ModalOS>
    </div>
  );
}
