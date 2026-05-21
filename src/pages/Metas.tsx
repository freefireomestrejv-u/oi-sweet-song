import { useState, useEffect, useCallback } from "react";
import { getDataBrasilia } from "@/utils/dataBrasilia";
import { useAuth } from "@/hooks/useAuth";
import { Navigate, Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useUnidades } from "@/hooks/useUnidades";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { CurrencyInput } from "@/components/ui/currency-input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import {
  LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, ReferenceLine
} from "recharts";
import {
  format, startOfMonth, endOfMonth, differenceInDays,
  eachDayOfInterval, subMonths, parseISO
} from "date-fns";
import { getCicloAtual } from "@/utils/cicloFinanceiro";
import { ptBR } from "date-fns/locale";
import {
  ArrowLeft, Target, TrendingUp, TrendingDown, DollarSign, ShoppingCart, Receipt,
  Plus, Edit2, Trash2, Pause, Play, AlertTriangle, CheckCircle2, Flame,
  RefreshCw, BarChart3, Zap, Wallet
} from "lucide-react";

// ── Helpers ────────────────────────────────────────────────────────────────
import { formatBRL, formatBRLShort } from "@/utils/format";
const fmt = formatBRL;
const fmtShort = formatBRLShort;
function fmtPct(val: number) {
  return `${Number(val).toFixed(1)}%`;
}

const TIPO_META_LABELS: Record<string, string> = {
  faturamento_bruto: "Faturamento Bruto",
  lucro_liquido: "Lucro Líquido",
  ticket_medio: "Ticket Médio",
  qtd_vendas: "Qtd. de Vendas",
};

const TIPO_META_ICONS: Record<string, React.ElementType> = {
  faturamento_bruto: TrendingUp,
  lucro_liquido: DollarSign,
  ticket_medio: Receipt,
  qtd_vendas: ShoppingCart,
};

const PERIODO_LABELS: Record<string, string> = {
  mensal: "Mensal",
  semanal: "Semanal",
  anual: "Anual",
  personalizado: "Personalizado",
};

// ── Types ──────────────────────────────────────────────────────────────────

type Meta = {
  id: string;
  tipo: string;
  valor_meta: number;
  periodo: string;
  data_inicio: string;
  data_fim: string;
  descricao: string | null;
  ativo: boolean;
  created_at: string;
};

type DadosRealizados = {
  faturamento_bruto: number;
  total_custo_insumos: number;
  total_perdas: number;
  total_gastos_fixos: number;
  total_gastos_variaveis: number;
  total_imposto: number;
  lucro_liquido: number;
  ticket_medio: number;
  qtd_vendas: number;
  config_imposto: { tipo: string | null; percentual: number | null; valor_das: number | null };
  faturamento_dia_a_dia: { data: string; valor: number }[];
};

// ── Design System (themed) ─────────────────────────────────────────────────
import { CardOS, ButtonOS, InputOS, LabelOS, BadgeOS } from "@/utils/themeDesignSystem";

// ── MetaProgressCard ───────────────────────────────────────────────────────

function MetaProgressCard({ meta, realizado }: { meta: Meta; realizado: DadosRealizados }) {
  const Icon = TIPO_META_ICONS[meta.tipo] || Target;

  let valorReal = 0;
  switch (meta.tipo) {
    case "faturamento_bruto": valorReal = realizado.faturamento_bruto; break;
    case "lucro_liquido": valorReal = realizado.lucro_liquido; break;
    case "ticket_medio": valorReal = realizado.ticket_medio; break;
    case "qtd_vendas": valorReal = realizado.qtd_vendas; break;
  }

  const pct = meta.valor_meta > 0 ? Math.min((valorReal / meta.valor_meta) * 100, 100) : 0;
  const isMonetary = meta.tipo !== "qtd_vendas";
  const display = isMonetary ? fmt(valorReal) : valorReal.toFixed(0);
  const metaDisplay = isMonetary ? fmt(meta.valor_meta) : meta.valor_meta.toFixed(0);

  const isSuccess = pct >= 100;
  const isWarning = pct >= 70 && pct < 100;
  const statusColor = isSuccess ? "text-primary" : isWarning ? "text-amber-400" : "text-foreground";
  const progressColor = isSuccess ? "bg-primary" : isWarning ? "bg-amber-400" : "bg-muted-foreground";

  return (
    <CardOS className="p-5">
      <div className="flex items-start justify-between gap-2 mb-6">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-2xl bg-primary/10 border border-primary/20">
            <Icon className="h-5 w-5 text-primary" />
          </div>
          <div>
            <p className="text-xs font-bold text-muted-foreground uppercase tracking-widest">{TIPO_META_LABELS[meta.tipo]}</p>
            {meta.descricao && <p className="text-sm text-muted-foreground font-medium mt-0.5">{meta.descricao}</p>}
          </div>
        </div>
        <BadgeOS variant={meta.ativo ? "success" : "default"}>{PERIODO_LABELS[meta.periodo]}</BadgeOS>
      </div>

      <div className="space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-1">
          <span className={`text-3xl font-extrabold tracking-tight ${statusColor}`}>{display}</span>
          <span className="text-sm font-medium text-muted-foreground sm:mb-1">de {metaDisplay}</span>
        </div>
        <div className="relative h-2.5 w-full overflow-hidden rounded-full bg-muted border border-border">
          <div className={`h-full transition-all duration-1000 rounded-full ${progressColor}`} style={{ width: `${pct}%` }} />
        </div>
        <p className={`text-xs font-bold uppercase tracking-wider ${statusColor}`}>{fmtPct(pct)} atingido</p>
      </div>
    </CardOS>
  );
}

// ── AlertaBanner ───────────────────────────────────────────────────────────

function AlertaBanner({ pct, projecao, meta }: { pct: number; projecao: number; meta: number }) {
  if (pct >= 100) return (
    <div className="rounded-[1.5rem] border border-primary/30 bg-primary/10 p-4 flex items-center gap-3">
      <CheckCircle2 className="h-5 w-5 text-primary shrink-0" />
      <p className="text-sm text-primary font-bold">Meta atingida! Parabéns, continue assim!</p>
    </div>
  );
  if (projecao >= meta) return (
    <div className="rounded-[1.5rem] border border-amber-400/30 bg-amber-400/10 p-4 flex items-center gap-3">
      <Flame className="h-5 w-5 text-amber-400 shrink-0" />
      <p className="text-sm text-foreground"><strong className="text-amber-400">Otimo ritmo!</strong> Se continuar assim, ultrapassará a meta (projeção: {fmt(projecao)}).</p>
    </div>
  );
  if (pct >= 70) return (
    <div className="rounded-[1.5rem] border border-amber-400/30 bg-amber-400/10 p-4 flex items-center gap-3">
      <AlertTriangle className="h-5 w-5 text-amber-400 shrink-0" />
      <p className="text-sm text-foreground"><strong className="text-amber-400">Atenção:</strong> A projeção indica que não atingirá a meta. Faltam {fmt(meta - projecao)}.</p>
    </div>
  );
  return (
    <div className="rounded-[1.5rem] border border-red-500/30 bg-red-500/10 p-4 flex items-center gap-3">
      <TrendingDown className="h-5 w-5 text-red-400 shrink-0" />
      <p className="text-sm text-foreground"><strong className="text-red-400">Abaixo da meta.</strong> Projeção atual é de {fmt(projecao)} — {fmt(meta - projecao)} abaixo do objetivo.</p>
    </div>
  );
}

// ── MetaModal (real, com Supabase) ─────────────────────────────────────────

function MetaModal({ meta, onClose, onSave, estabelecimentoId }: {
  meta?: Meta;
  onClose: () => void;
  onSave: () => void;
  estabelecimentoId: string;
}) {
  const fimMes = format(endOfMonth(getDataBrasilia()), "yyyy-MM-dd");
  const [tipo, setTipo] = useState(meta?.tipo ?? "faturamento_bruto");
  const [valorMeta, setValorMeta] = useState(meta?.valor_meta?.toString() ?? "");
  const [periodo, setPeriodo] = useState(meta?.periodo ?? "mensal");
  const [dataInicio, setDataInicio] = useState(meta?.data_inicio ?? format(startOfMonth(getDataBrasilia()), "yyyy-MM-dd"));
  const [dataFim, setDataFim] = useState(meta?.data_fim ?? fimMes);
  const [descricao, setDescricao] = useState(meta?.descricao ?? "");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (periodo === "mensal") {
      const now = getDataBrasilia();
      setDataInicio(format(startOfMonth(now), "yyyy-MM-dd"));
      setDataFim(format(endOfMonth(now), "yyyy-MM-dd"));
    } else if (periodo === "semanal") {
      const d = getDataBrasilia();
      const monday = new Date(d);
      monday.setDate(d.getDate() - d.getDay() + 1);
      const sunday = new Date(monday);
      sunday.setDate(monday.getDate() + 6);
      setDataInicio(format(monday, "yyyy-MM-dd"));
      setDataFim(format(sunday, "yyyy-MM-dd"));
    } else if (periodo === "anual") {
      const now = getDataBrasilia();
      setDataInicio(`${now.getFullYear()}-01-01`);
      setDataFim(`${now.getFullYear()}-12-31`);
    }
  }, [periodo]);

  async function handleSave() {
    if (!valorMeta || isNaN(Number(valorMeta))) {
      toast.error("Informe um valor válido para a meta.");
      return;
    }
    setSaving(true);
    try {
      if (meta) {
        const { error } = await supabase
          .from("metas_financeiras" as any)
          .update({ tipo, valor_meta: Number(valorMeta), periodo, data_inicio: dataInicio, data_fim: dataFim, descricao: descricao || null })
          .eq("id", meta.id);
        if (error) throw error;
      } else {
        const { error } = await supabase
          .from("metas_financeiras" as any)
          .insert({ estabelecimento_id: estabelecimentoId, tipo, valor_meta: Number(valorMeta), periodo, data_inicio: dataInicio, data_fim: dataFim, descricao: descricao || null });
        if (error) throw error;
      }
      toast.success(meta ? "Meta atualizada!" : "Meta criada!");
      onSave();
      onClose();
    } catch (err: any) {
      toast.error(err.message ?? "Erro ao salvar meta.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="max-w-sm border-border bg-card text-foreground sm:rounded-[2rem]">
        <DialogHeader>
          <DialogTitle className="text-foreground">{meta ? "Editar Meta" : "Nova Meta"}</DialogTitle>
        </DialogHeader>
        <div className="space-y-4 py-2">
          <div className="space-y-2">
            <LabelOS>Tipo de meta</LabelOS>
            <Select value={tipo} onValueChange={setTipo}>
              <SelectTrigger className="bg-background border-border text-foreground rounded-xl">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="bg-popover border-border text-popover-foreground">
                {Object.entries(TIPO_META_LABELS).map(([k, v]) => (
                  <SelectItem key={k} value={k}>{v}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <LabelOS>{tipo === "qtd_vendas" ? "Qtd. de vendas" : "Valor (R$)"}</LabelOS>
            <InputOS type="number" placeholder={tipo === "qtd_vendas" ? "Ex: 1200" : "Ex: 50000"} value={valorMeta} onChange={(e: any) => setValorMeta(e.target.value)} />
          </div>
          <div className="space-y-2">
            <LabelOS>Período</LabelOS>
            <Select value={periodo} onValueChange={setPeriodo}>
              <SelectTrigger className="bg-background border-border text-foreground rounded-xl">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="bg-popover border-border text-popover-foreground">
                {Object.entries(PERIODO_LABELS).map(([k, v]) => (
                  <SelectItem key={k} value={k}>{v}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          {periodo === "personalizado" && (
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <LabelOS>Início</LabelOS>
                <InputOS type="date" value={dataInicio} onChange={(e: any) => setDataInicio(e.target.value)} />
              </div>
              <div className="space-y-2">
                <LabelOS>Fim</LabelOS>
                <InputOS type="date" value={dataFim} onChange={(e: any) => setDataFim(e.target.value)} />
              </div>
            </div>
          )}
          <div className="space-y-2">
            <LabelOS>Descrição (opcional)</LabelOS>
            <InputOS placeholder="Ex: Meta de lançamento" value={descricao} onChange={(e: any) => setDescricao(e.target.value)} />
          </div>
        </div>
        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={onClose} disabled={saving} className="border-border bg-transparent text-foreground hover:bg-accent">Cancelar</Button>
          <Button onClick={handleSave} disabled={saving} className="bg-primary text-primary-foreground hover:bg-primary/90 rounded-full font-bold">
            {saving ? "Salvando..." : "Salvar"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ── SimuladorMeta ──────────────────────────────────────────────────────────

function SimuladorMeta({ realizado }: { realizado: DadosRealizados }) {
  const [metaFaturamento, setMetaFaturamento] = useState(60000);
  const [ticketSimulado, setTicketSimulado] = useState(realizado.ticket_medio > 0 ? realizado.ticket_medio : 35);

  const ticketVal = ticketSimulado || realizado.ticket_medio;
  const metaVal = metaFaturamento || 0;
  const faltaFaturar = Math.max(metaVal - realizado.faturamento_bruto, 0);
  const vendasNecessarias = ticketVal > 0 ? Math.ceil(faltaFaturar / ticketVal) : 0;
  const diasRestantes = differenceInDays(endOfMonth(getDataBrasilia()), getDataBrasilia()) + 1;
  const vendasPorDia = diasRestantes > 0 ? Math.ceil(vendasNecessarias / diasRestantes) : 0;
  const crescimentoNecessario = realizado.faturamento_bruto > 0
    ? (((metaVal - realizado.faturamento_bruto) / realizado.faturamento_bruto) * 100).toFixed(1)
    : "—";

  return (
    <div className="space-y-6">
      <div className="rounded-[1.5rem] border border-primary/20 bg-primary/5 p-4 flex items-start gap-3">
        <Zap className="h-5 w-5 text-primary shrink-0 mt-0.5" />
        <p className="text-sm text-muted-foreground leading-relaxed">
          Digite quanto você quer faturar e o valor médio de cada venda. O simulador calcula automaticamente quantas vendas você precisa fazer por dia pra bater a meta.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <CardOS variant="outline" className="p-5">
          <LabelOS>Quanto você quer faturar?</LabelOS>
          <CurrencyInput value={metaFaturamento} onChange={setMetaFaturamento} className="text-xl font-bold" />
        </CardOS>
        <CardOS variant="outline" className="p-5">
          <LabelOS>Valor médio de cada venda</LabelOS>
          <CurrencyInput value={ticketSimulado} onChange={setTicketSimulado} className="text-xl font-bold" />
        </CardOS>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <CardOS className="p-5">
          <p className="text-xs text-muted-foreground uppercase tracking-wider font-bold mb-1">Total de vendas</p>
          <p className="text-4xl font-extrabold text-foreground">{vendasNecessarias.toLocaleString("pt-BR")}</p>
          <p className="text-xs font-medium text-muted-foreground mt-2 leading-relaxed">
            {faltaFaturar > 0
              ? `Faltam ${fmt(faltaFaturar)} pra meta. Com ticket de ${fmt(ticketVal)}, você precisa de ${vendasNecessarias} vendas.`
              : "Você já atingiu a meta!"}
          </p>
        </CardOS>
        <CardOS className="p-5 border border-primary/20 bg-primary/5">
          <p className="text-xs text-primary uppercase tracking-wider font-bold mb-1">Vendas por dia</p>
          <p className="text-4xl font-extrabold text-primary">{vendasPorDia}</p>
          <p className="text-xs font-medium text-muted-foreground mt-2 leading-relaxed">
            {diasRestantes > 0
              ? `Faltam ${diasRestantes} dias no mês. Distribuindo, você precisa de ~${vendasPorDia} vendas por dia.`
              : "Último dia do mês!"}
          </p>
        </CardOS>
        <CardOS className="p-5">
          <p className="text-xs text-muted-foreground uppercase tracking-wider font-bold mb-1">Esforço extra</p>
          <p className={`text-4xl font-extrabold ${Number(crescimentoNecessario) > 0 ? "text-amber-400" : "text-primary"}`}>
            {crescimentoNecessario !== "—" ? `${crescimentoNecessario}%` : "—"}
          </p>
          <p className="text-xs font-medium text-muted-foreground mt-2 leading-relaxed">
            {Number(crescimentoNecessario) > 0
              ? `Você precisa crescer ${crescimentoNecessario}% em relação ao faturamento atual (${fmtShort(realizado.faturamento_bruto)}).`
              : `Seu ritmo atual já supera a meta! Atual: ${fmtShort(realizado.faturamento_bruto)}.`}
          </p>
        </CardOS>
      </div>
    </div>
  );
}

// ── Main ───────────────────────────────────────────────────────────────────

export default function Metas() {
  const { usuario, loading } = useAuth();
  const [metas, setMetas] = useState<Meta[]>([]);
  const [realizado, setRealizado] = useState<DadosRealizados | null>(null);
  const [loadingData, setLoadingData] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingMeta, setEditingMeta] = useState<Meta | undefined>(undefined);
  const [activeTab, setActiveTab] = useState("metas");

  const hoje = getDataBrasilia();
  // Buscar dia_fechamento para usar ciclo financeiro
  const [diaFechamento, setDiaFechamento] = useState(1);
  
  const ciclo = getCicloAtual(diaFechamento, hoje);
  const inicioMes = ciclo.inicio;
  const fimMes = ciclo.fim;
  const diasPassados = differenceInDays(hoje, inicioMes) + 1;
  const totalDias = differenceInDays(fimMes, inicioMes) + 1;

  const fetchDados = useCallback(async () => {
    setLoadingData(true);
    try {
      // Buscar config financeira para dia_fechamento
      const { data: cfgData } = await supabase.from("configuracoes_financeiras").select("dia_fechamento, tipo_imposto, percentual_imposto, valor_das").limit(1).maybeSingle();
      const diaFech = (cfgData as any)?.dia_fechamento ?? 1;
      setDiaFechamento(diaFech);
      const cicloAtual = getCicloAtual(diaFech);
      const inicioStr = format(cicloAtual.inicio, "yyyy-MM-dd");
      const fimStr = format(cicloAtual.fim, "yyyy-MM-dd");
      const inicioISO = cicloAtual.inicio.toISOString();
      const fimISO = cicloAtual.fim.toISOString();

      const [metasRes, vendasRes, perdasRes, fixosRes, variaveisRes, comandasRes] = await Promise.all([
        supabase.from("metas_financeiras" as any).select("*").eq("ativo", true).order("created_at", { ascending: false }),
        supabase.from("pagamentos").select("valor, criado_em").gte("criado_em", inicioISO).lte("criado_em", fimISO),
        supabase.from("perdas").select("valor_total_custo, created_at").gte("created_at", inicioISO).lte("created_at", fimISO),
        supabase.from("gastos_fixos").select("valor").eq("ativo", true),
        supabase.from("gastos_variaveis").select("valor, data_referencia").gte("data_referencia", inicioStr).lte("data_referencia", fimStr),
        supabase.from("comandas").select("valor_total, created_at, status").gte("created_at", inicioISO).lte("created_at", fimISO).eq("status", "fechada"),
      ]);

      setMetas((metasRes.data ?? []) as unknown as Meta[]);

      const pagamentos = vendasRes.data ?? [];
      const faturamentoBruto = pagamentos.reduce((s: number, p: any) => s + Number(p.valor ?? 0), 0);
      const comandas = comandasRes.data ?? [];
      const qtdVendas = comandas.length;
      const ticketMedio = qtdVendas > 0 ? faturamentoBruto / qtdVendas : 0;
      const totalPerdas = (perdasRes.data ?? []).reduce((s: number, p: any) => s + Number(p.valor_total_custo ?? 0), 0);
      const totalFixos = (fixosRes.data ?? []).reduce((s: number, g: any) => s + Number(g.valor ?? 0), 0);
      const totalVariaveis = (variaveisRes.data ?? []).reduce((s: number, g: any) => s + Number(g.valor ?? 0), 0);

      const tipoImposto = (cfgData as any)?.tipo_imposto ?? null;
      const pctImposto = Number((cfgData as any)?.percentual_imposto ?? 0);
      const valDas = Number((cfgData as any)?.valor_das ?? 0);
      let totalImposto = 0;
      if (tipoImposto === "percentual") totalImposto = (faturamentoBruto * pctImposto) / 100;
      else if (tipoImposto === "fixo") totalImposto = valDas;

      const lucroLiquido = faturamentoBruto - totalImposto - totalFixos - totalVariaveis - totalPerdas;

      const diasMes = eachDayOfInterval({ start: inicioMes, end: hoje });
      const pagPorDia: Record<string, number> = {};
      pagamentos.forEach((p: any) => {
        const dia = format(new Date(p.criado_em), "yyyy-MM-dd");
        pagPorDia[dia] = (pagPorDia[dia] ?? 0) + Number(p.valor ?? 0);
      });
      const faturamentoDiaDia = diasMes.map(d => ({
        data: format(d, "dd/MM"),
        valor: pagPorDia[format(d, "yyyy-MM-dd")] ?? 0,
      }));

      setRealizado({
        faturamento_bruto: faturamentoBruto,
        total_custo_insumos: 0,
        total_perdas: totalPerdas,
        total_gastos_fixos: totalFixos,
        total_gastos_variaveis: totalVariaveis,
        total_imposto: totalImposto,
        lucro_liquido: lucroLiquido,
        ticket_medio: ticketMedio,
        qtd_vendas: qtdVendas,
        config_imposto: { tipo: tipoImposto, percentual: pctImposto, valor_das: valDas },
        faturamento_dia_a_dia: faturamentoDiaDia,
      });
    } catch (err: any) {
      toast.error(err.message ?? "Erro ao carregar dados.");
    } finally {
      setLoadingData(false);
    }
  }, []);

  useEffect(() => { fetchDados(); }, [fetchDados]);

  async function toggleAtivo(meta: Meta) {
    const { error } = await supabase.from("metas_financeiras" as any).update({ ativo: !meta.ativo }).eq("id", meta.id);
    if (error) { toast.error("Erro ao atualizar meta."); return; }
    toast.success(meta.ativo ? "Meta pausada." : "Meta reativada.");
    fetchDados();
  }

  async function deleteMeta(id: string) {
    const { error } = await supabase.from("metas_financeiras" as any).delete().eq("id", id);
    if (error) { toast.error("Erro ao deletar meta."); return; }
    toast.success("Meta removida.");
    fetchDados();
  }

  // ProtectedRoute handles auth loading
  if (!usuario) return <Navigate to="/login" replace />;

  const metaMensal = metas.find(m => m.tipo === "faturamento_bruto" && m.periodo === "mensal" && m.ativo);
  const mediadiaria = realizado && diasPassados > 0 ? realizado.faturamento_bruto / diasPassados : 0;
  const projecaoFat = mediadiaria * totalDias;
  const pctMeta = metaMensal && realizado ? Math.min((realizado.faturamento_bruto / metaMensal.valor_meta) * 100, 100) : 0;

  return (
    <div className="min-h-full bg-background text-foreground font-sans selection:bg-primary/30 selection:text-primary pb-20">

      {/* Header */}
      <header className="border-b border-border bg-background/80 backdrop-blur-md sticky top-0 z-10 px-6 py-4 flex items-center gap-4">
        <Link to="/">
          <ButtonOS variant="outline" size="icon" className="h-10 w-10 shrink-0 rounded-xl">
            <ArrowLeft className="h-5 w-5" />
          </ButtonOS>
        </Link>
        <div className="flex-1 min-w-0">
          <h1 className="text-xl font-bold text-foreground tracking-tight">Metas & Projeção</h1>
          <p className="text-xs font-medium text-muted-foreground uppercase tracking-widest mt-0.5">
            {format(getDataBrasilia(), "MMMM 'de' yyyy", { locale: ptBR })}
          </p>
        </div>
        <ButtonOS variant="ghost" size="icon" onClick={fetchDados} disabled={loadingData} className="rounded-xl">
          <RefreshCw className={`h-5 w-5 ${loadingData ? "animate-spin" : ""}`} />
        </ButtonOS>
      </header>

      {loadingData && !realizado ? (
        <div className="flex items-center justify-center py-32">
          <RefreshCw className="h-8 w-8 animate-spin text-primary" />
        </div>
      ) : realizado && (
        <main className="max-w-5xl mx-auto p-6 space-y-8">

          {/* Bento Grid */}
          <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
            <CardOS variant="orange" className="md:col-span-2 justify-between min-h-[220px]">
              <div className="flex justify-between items-start mb-4">
                <div className="flex items-center gap-2">
                  <div className="w-10 h-10 rounded-full border border-black/10 bg-black/5 flex items-center justify-center">
                    <Wallet className="h-5 w-5 opacity-80" />
                  </div>
                  <div>
                    <p className="text-xs font-bold opacity-70 uppercase tracking-widest leading-none">Visão do Mês</p>
                    <p className="text-sm font-semibold opacity-90 leading-none mt-1">Dia {diasPassados}/{totalDias}</p>
                  </div>
                </div>
                <div className="bg-black/10 px-3 py-1 rounded-full text-[10px] font-bold tracking-wider opacity-90 uppercase">Atual</div>
              </div>
              <div className="mt-4">
                <p className="text-sm font-bold opacity-70 mb-1 tracking-wide uppercase">Faturamento Bruto</p>
                <h2 className="font-extrabold tracking-tighter leading-none mb-4 whitespace-nowrap" style={{ fontSize: "clamp(1.75rem, 4vw, 3rem)" }}>
                  {fmt(realizado.faturamento_bruto)}
                </h2>
                <div className="flex items-center gap-4 pt-4 border-t border-black/10">
                  <div>
                    <p className="text-[10px] font-bold opacity-70 uppercase tracking-widest mb-0.5">Projeção Final</p>
                    <p className="text-lg font-extrabold">{fmt(projecaoFat)}</p>
                  </div>
                  {metaMensal && (
                    <div className="pl-4 border-l border-black/10">
                      <p className="text-[10px] font-bold opacity-70 uppercase tracking-widest mb-0.5">Meta</p>
                      <p className="text-lg font-bold opacity-90">{fmt(metaMensal.valor_meta)}</p>
                    </div>
                  )}
                </div>
              </div>
            </CardOS>

            <div className="md:col-span-3 grid grid-cols-1 gap-4">
              <CardOS className="justify-center">
                <div className="w-10 h-10 bg-primary/10 rounded-2xl flex items-center justify-center mb-4 border border-primary/20">
                  <TrendingUp className="h-5 w-5 text-primary" />
                </div>
                <p className="text-xs font-bold text-muted-foreground uppercase tracking-widest mb-1">Lucro Líquido</p>
                <p className={`text-2xl lg:text-3xl font-extrabold tracking-tight ${realizado.lucro_liquido >= 0 ? "text-foreground" : "text-red-400"}`}>
                  {fmt(realizado.lucro_liquido)}
                </p>
                <p className="text-xs font-medium text-muted-foreground mt-2">Após impostos e custos</p>
              </CardOS>
              <CardOS className="justify-center">
                <div className="w-10 h-10 bg-muted rounded-2xl flex items-center justify-center mb-4 border border-border">
                  <Receipt className="h-5 w-5 text-muted-foreground" />
                </div>
                <p className="text-xs font-bold text-muted-foreground uppercase tracking-widest mb-1">Ticket Médio</p>
                <p className="text-2xl lg:text-3xl font-extrabold text-foreground tracking-tight">{fmt(realizado.ticket_medio)}</p>
                <p className="text-xs font-medium text-muted-foreground mt-2"><strong className="text-foreground">{realizado.qtd_vendas}</strong> pedidos no mês</p>
              </CardOS>
            </div>
          </div>

          {metaMensal && <AlertaBanner pct={pctMeta} projecao={projecaoFat} meta={metaMensal.valor_meta} />}

          {/* Tabs */}
          <div className="flex gap-2 border-b border-border pb-6 overflow-x-auto">
            {[
              { id: "metas", label: "Metas" },
              { id: "projecao", label: "Projeção Financeira" },
              { id: "simulador", label: "Simulador" },
            ].map(tab => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`px-5 py-2.5 rounded-full text-sm font-bold transition-all whitespace-nowrap ${
                  activeTab === tab.id
                    ? "bg-primary text-primary-foreground"
                    : "bg-card text-muted-foreground hover:text-foreground hover:bg-accent border border-border"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* ABA: METAS */}
          {activeTab === "metas" && (
            <div className="space-y-4">
              <div className="flex items-center justify-between mb-2">
                <p className="text-sm font-bold text-muted-foreground uppercase tracking-widest">
                  {metas.length} meta{metas.length !== 1 ? "s" : ""} ativa{metas.length !== 1 ? "s" : ""}
                </p>
                <ButtonOS size="sm" className="gap-2" onClick={() => { setEditingMeta(undefined); setModalOpen(true); }}>
                  <Plus className="h-4 w-4" /> Nova Meta
                </ButtonOS>
              </div>

              {metas.length === 0 ? (
                <CardOS className="py-16 items-center text-center border-dashed border-white/20">
                  <Target className="h-10 w-10 text-muted-foreground mb-4" />
                  <p className="text-lg font-bold text-foreground mb-2">Nenhuma meta criada</p>
                  <p className="text-sm text-muted-foreground mb-6">Defina objetivos financeiros para a sua unidade.</p>
                  <ButtonOS onClick={() => { setEditingMeta(undefined); setModalOpen(true); }}>Criar primeira meta</ButtonOS>
                </CardOS>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {metas.map(meta => (
                    <div key={meta.id} className={`flex flex-col gap-2 ${meta.ativo ? "" : "opacity-50 grayscale"}`}>
                      <MetaProgressCard meta={meta} realizado={realizado} />
                      <div className="flex items-center justify-end gap-2 px-2">
                        <ButtonOS variant="ghost" size="sm" className="h-8 gap-1.5" onClick={() => { setEditingMeta(meta); setModalOpen(true); }}>
                          <Edit2 className="h-3 w-3" /> Editar
                        </ButtonOS>
                        <ButtonOS variant="ghost" size="sm" className="h-8 gap-1.5" onClick={() => toggleAtivo(meta)}>
                          {meta.ativo ? <><Pause className="h-3 w-3" /> Pausar</> : <><Play className="h-3 w-3" /> Reativar</>}
                        </ButtonOS>
                        <ButtonOS variant="danger" size="sm" className="h-8 gap-1.5" onClick={() => deleteMeta(meta.id)}>
                          <Trash2 className="h-3 w-3" /> Remover
                        </ButtonOS>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* ABA: PROJEÇÃO */}
          {activeTab === "projecao" && (
            <div className="space-y-4">
              {/* Explicação didática */}
              <div className="rounded-[1.5rem] border border-primary/20 bg-primary/5 p-4 flex items-start gap-3">
                <BarChart3 className="h-5 w-5 text-primary shrink-0 mt-0.5" />
                <p className="text-sm text-muted-foreground leading-relaxed">
                  Aqui mostramos uma estimativa do seu mês baseada no seu ritmo de vendas até agora. Quanto mais dias passam, mais precisa fica a projeção.
                </p>
              </div>

              <div className="grid grid-cols-1 gap-4">
                {/* Card 1: Média diária */}
                <CardOS className="p-5">
                <p className="text-xs font-bold text-muted-foreground uppercase tracking-widest mb-1">Sua média diária</p>
                  <p className="text-3xl font-extrabold text-foreground mt-1">{fmt(mediadiaria)}</p>
                  <p className="text-sm font-medium text-muted-foreground mt-3 leading-relaxed">
                    Nos últimos <strong className="text-foreground">{diasPassados} dias</strong> você vendeu {fmt(realizado.faturamento_bruto)} no total. Isso dá uma média de <strong className="text-foreground">{fmt(mediadiaria)}</strong> por dia.
                  </p>
                </CardOS>

                {/* Card 2: Projeção de faturamento */}
                <CardOS className="p-5 border-primary/20 bg-primary/5">
                  <p className="text-xs font-bold text-primary uppercase tracking-widest mb-1">Projeção de faturamento</p>
                  <p className="text-3xl font-extrabold text-primary mt-1">{fmt(projecaoFat)}</p>
                  <p className="text-sm font-medium text-muted-foreground mt-3 leading-relaxed">
                    Se você continuar vendendo <strong className="text-primary">{fmt(mediadiaria)}</strong> por dia durante os <strong className="text-foreground">{totalDias - diasPassados}</strong> dias que faltam, esperamos que o seu faturamento total do mês chegue a <strong className="text-primary">{fmt(projecaoFat)}</strong>.
                  </p>
                </CardOS>

                {/* Card 3: Projeção de lucro */}
                {(() => {
                  const margemPct = realizado.faturamento_bruto > 0 ? (realizado.lucro_liquido / realizado.faturamento_bruto) * 100 : 0;
                  const projecaoLucro = projecaoFat * (margemPct / 100);
                  return (
                    <CardOS className="p-5">
                      <p className="text-xs font-bold text-muted-foreground uppercase tracking-widest mb-1">Projeção de lucro</p>
                      <p className={`text-3xl font-extrabold mt-1 ${projecaoLucro >= 0 ? "text-foreground" : "text-red-400"}`}>{fmt(projecaoLucro)}</p>
                      <p className="text-sm font-medium text-muted-foreground mt-3 leading-relaxed">
                        Hoje sua margem de lucro está em <strong className="text-foreground">{fmtPct(margemPct)}</strong>. Mantendo esse ritmo, o lucro estimado no final do mês será de <strong className={projecaoLucro >= 0 ? "text-foreground" : "text-red-400"}>{fmt(projecaoLucro)}</strong>.
                      </p>
                    </CardOS>
                  );
                })()}

                {/* Card 4: Meta */}
                {metaMensal && (
                  <CardOS className={`p-5 ${projecaoFat >= metaMensal.valor_meta ? "border-primary/20 bg-primary/5" : "border-amber-400/20 bg-amber-400/5"}`}>
                    <p className={`text-xs font-bold uppercase tracking-widest mb-1 ${projecaoFat >= metaMensal.valor_meta ? "text-primary" : "text-amber-400"}`}>
                      {projecaoFat >= metaMensal.valor_meta ? "Vai superar a meta!" : "Atenção com a meta"}
                    </p>
                    <p className={`text-3xl font-extrabold mt-1 ${projecaoFat >= metaMensal.valor_meta ? "text-primary" : "text-amber-400"}`}>
                      {fmt(Math.abs(projecaoFat - metaMensal.valor_meta))}
                    </p>
                    <p className="text-sm font-medium text-muted-foreground mt-3 leading-relaxed">
                      {projecaoFat >= metaMensal.valor_meta
                        ? `Sua meta é de ${fmt(metaMensal.valor_meta)} e a projeção é de ${fmt(projecaoFat)}. No ritmo atual, você vai ultrapassar a meta em ${fmt(projecaoFat - metaMensal.valor_meta)}!`
                        : `Sua meta é de ${fmt(metaMensal.valor_meta)}, mas a projeção indica ${fmt(projecaoFat)}. Faltam ${fmt(metaMensal.valor_meta - projecaoFat)} — tente aumentar as vendas nos próximos dias.`}
                    </p>
                  </CardOS>
                )}
              </div>
            </div>
          )}

          {/* ABA: SIMULADOR */}
          {activeTab === "simulador" && <SimuladorMeta realizado={realizado} />}

        </main>
      )}

      {modalOpen && (
        <MetaModal
          meta={editingMeta}
          onClose={() => setModalOpen(false)}
          onSave={fetchDados}
          estabelecimentoId={usuario!.estabelecimento_id}
        />
      )}
    </div>
  );
}
