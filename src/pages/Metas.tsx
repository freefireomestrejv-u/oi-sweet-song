import { useState, useEffect, useCallback } from "react";
import { useAuth } from "@/hooks/useAuth";
import { Navigate, Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  ArrowLeft,
  Target,
  TrendingUp,
  TrendingDown,
  DollarSign,
  ShoppingCart,
  Receipt,
  Plus,
  Edit2,
  Trash2,
  Pause,
  Play,
  AlertTriangle,
  CheckCircle2,
  Flame,
  BarChart3,
  RefreshCw,
  Calculator,
  ChevronRight,
  Minus,
  Zap,
} from "lucide-react";
import { toast } from "sonner";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  ReferenceLine,
  CartesianGrid,
} from "recharts";
import {
  format,
  startOfMonth,
  endOfMonth,
  differenceInDays,
  parseISO,
  eachDayOfInterval,
  subMonths,
} from "date-fns";
import { ptBR } from "date-fns/locale";

// ── helpers ────────────────────────────────────────────────
function fmt(val: number) {
  return `R$ ${Number(val).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}
function fmtShort(val: number) {
  if (val >= 1000) return `R$ ${(val / 1000).toFixed(1)}k`;
  return `R$ ${val.toFixed(0)}`;
}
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

// ── types ──────────────────────────────────────────────────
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

// ── sub-components ─────────────────────────────────────────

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

  const statusColor =
    pct >= 100 ? "text-[hsl(142,71%,38%)]" :
    pct >= 70 ? "text-[hsl(38,92%,50%)]" :
    "text-destructive";

  const progressColor =
    pct >= 100 ? "bg-[hsl(142,71%,45%)]" :
    pct >= 70 ? "bg-[hsl(38,92%,50%)]" :
    "bg-destructive";

  return (
    <Card>
      <CardContent className="p-4 space-y-3">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2">
            <div className="p-1.5 rounded-md bg-primary/10">
              <Icon className="h-4 w-4 text-primary" />
            </div>
            <div>
              <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">{TIPO_META_LABELS[meta.tipo]}</p>
              {meta.descricao && <p className="text-xs text-muted-foreground">{meta.descricao}</p>}
            </div>
          </div>
          <Badge variant={meta.ativo ? "secondary" : "outline"} className="text-xs shrink-0">
            {PERIODO_LABELS[meta.periodo]}
          </Badge>
        </div>

        <div className="space-y-1.5">
          <div className="flex items-end justify-between">
            <span className={`text-xl font-bold ${statusColor}`}>{display}</span>
            <span className="text-sm text-muted-foreground">de {metaDisplay}</span>
          </div>
          <div className="relative h-2 w-full overflow-hidden rounded-full bg-secondary">
            <div
              className={`h-full transition-all ${progressColor}`}
              style={{ width: `${pct}%` }}
            />
          </div>
          <p className={`text-xs font-semibold ${statusColor}`}>{fmtPct(pct)} atingido</p>
        </div>
      </CardContent>
    </Card>
  );
}

function AlertaBanner({ pct, projecao, meta }: { pct: number; projecao: number; meta: number }) {
  if (pct >= 100) {
    return (
      <div className="rounded-lg border border-[hsl(142,71%,45%)]/30 bg-[hsl(142,71%,45%)]/5 p-3 flex items-center gap-2">
        <CheckCircle2 className="h-4 w-4 text-[hsl(142,71%,38%)] shrink-0" />
        <p className="text-sm text-foreground font-medium">🎉 Meta atingida! Parabéns, continue assim!</p>
      </div>
    );
  }
  if (projecao >= meta) {
    return (
      <div className="rounded-lg border border-[hsl(38,92%,50%)]/30 bg-[hsl(38,92%,50%)]/5 p-3 flex items-center gap-2">
        <Flame className="h-4 w-4 text-[hsl(38,92%,50%)] shrink-0" />
        <p className="text-sm text-foreground">
          <strong>🔥 Ótimo ritmo!</strong> Se continuar assim, você ultrapassará a meta (projeção: {fmt(projecao)}).
        </p>
      </div>
    );
  }
  if (pct >= 70) {
    return (
      <div className="rounded-lg border border-[hsl(38,92%,50%)]/30 bg-[hsl(38,92%,50%)]/5 p-3 flex items-center gap-2">
        <AlertTriangle className="h-4 w-4 text-[hsl(38,92%,50%)] shrink-0" />
        <p className="text-sm text-foreground">
          <strong>⚠️ Atenção:</strong> A projeção indica que você não atingirá a meta. Faltam {fmt(meta - projecao)}.
        </p>
      </div>
    );
  }
  return (
    <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-3 flex items-center gap-2">
      <TrendingDown className="h-4 w-4 text-destructive shrink-0" />
      <p className="text-sm text-foreground">
        <strong>🧯 Você está abaixo da meta.</strong> A projeção atual é de apenas {fmt(projecao)} — {fmt(meta - projecao)} abaixo do objetivo.
      </p>
    </div>
  );
}

// ── Modal de criação/edição de meta ────────────────────────
function MetaModal({
  meta,
  onClose,
  onSave,
  estabelecimentoId,
}: {
  meta?: Meta;
  onClose: () => void;
  onSave: () => void;
  estabelecimentoId: string;
}) {
  const hoje = format(new Date(), "yyyy-MM-dd");
  const fimMes = format(endOfMonth(new Date()), "yyyy-MM-dd");

  const [tipo, setTipo] = useState(meta?.tipo ?? "faturamento_bruto");
  const [valorMeta, setValorMeta] = useState(meta?.valor_meta?.toString() ?? "");
  const [periodo, setPeriodo] = useState(meta?.periodo ?? "mensal");
  const [dataInicio, setDataInicio] = useState(meta?.data_inicio ?? format(startOfMonth(new Date()), "yyyy-MM-dd"));
  const [dataFim, setDataFim] = useState(meta?.data_fim ?? fimMes);
  const [descricao, setDescricao] = useState(meta?.descricao ?? "");
  const [saving, setSaving] = useState(false);

  // Auto-fill dates based on periodo
  useEffect(() => {
    if (periodo === "mensal") {
      setDataInicio(format(startOfMonth(new Date()), "yyyy-MM-dd"));
      setDataFim(format(endOfMonth(new Date()), "yyyy-MM-dd"));
    } else if (periodo === "semanal") {
      const d = new Date();
      const day = d.getDay();
      const monday = new Date(d);
      monday.setDate(d.getDate() - day + 1);
      const sunday = new Date(monday);
      sunday.setDate(monday.getDate() + 6);
      setDataInicio(format(monday, "yyyy-MM-dd"));
      setDataFim(format(sunday, "yyyy-MM-dd"));
    } else if (periodo === "anual") {
      setDataInicio(`${new Date().getFullYear()}-01-01`);
      setDataFim(`${new Date().getFullYear()}-12-31`);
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
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>{meta ? "Editar Meta" : "Nova Meta"}</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label>Tipo de meta</Label>
            <Select value={tipo} onValueChange={setTipo}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {Object.entries(TIPO_META_LABELS).map(([k, v]) => (
                  <SelectItem key={k} value={k}>{v}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label>{tipo === "qtd_vendas" ? "Qtd. de vendas" : "Valor (R$)"}</Label>
            <Input
              type="number"
              placeholder={tipo === "qtd_vendas" ? "Ex: 1200" : "Ex: 50000"}
              value={valorMeta}
              onChange={e => setValorMeta(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label>Período</Label>
            <Select value={periodo} onValueChange={setPeriodo}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {Object.entries(PERIODO_LABELS).map(([k, v]) => (
                  <SelectItem key={k} value={k}>{v}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          {(periodo === "personalizado") && (
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Início</Label>
                <Input type="date" value={dataInicio} onChange={e => setDataInicio(e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label>Fim</Label>
                <Input type="date" value={dataFim} onChange={e => setDataFim(e.target.value)} />
              </div>
            </div>
          )}
          <div className="space-y-1.5">
            <Label>Descrição (opcional)</Label>
            <Input placeholder="Ex: Meta de lançamento" value={descricao} onChange={e => setDescricao(e.target.value)} />
          </div>
        </div>
        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={onClose} disabled={saving}>Cancelar</Button>
          <Button onClick={handleSave} disabled={saving}>
            {saving ? "Salvando..." : "Salvar"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ── Simulador ──────────────────────────────────────────────
function SimuladorMeta({ realizado }: { realizado: DadosRealizados }) {
  const [metaFaturamento, setMetaFaturamento] = useState("60000");
  const [ticketSimulado, setTicketSimulado] = useState(realizado.ticket_medio.toFixed(2));

  const ticketVal = Number(ticketSimulado) || realizado.ticket_medio;
  const metaVal = Number(metaFaturamento) || 0;

  const vendasNecessarias = ticketVal > 0 ? Math.ceil(metaVal / ticketVal) : 0;
  const diasRestantes = differenceInDays(endOfMonth(new Date()), new Date()) + 1;
  const vendasPorDia = diasRestantes > 0 ? (vendasNecessarias / diasRestantes).toFixed(1) : "—";
  const crescimentoNecessario = realizado.faturamento_bruto > 0
    ? (((metaVal - realizado.faturamento_bruto) / realizado.faturamento_bruto) * 100).toFixed(1)
    : "—";

  return (
    <div className="space-y-5">
      <div className="rounded-lg border border-primary/20 bg-primary/5 p-3 flex items-start gap-2">
        <Zap className="h-4 w-4 text-primary shrink-0 mt-0.5" />
        <p className="text-sm text-muted-foreground">
          Simule cenários: defina uma meta e um ticket médio para descobrir quantas vendas precisará fazer.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <Label>Meta de faturamento (R$)</Label>
          <Input type="number" value={metaFaturamento} onChange={e => setMetaFaturamento(e.target.value)} />
        </div>
        <div className="space-y-1.5">
          <Label>Ticket médio (R$)</Label>
          <Input type="number" value={ticketSimulado} onChange={e => setTicketSimulado(e.target.value)} />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Card>
          <CardContent className="pt-4 pb-3 px-4">
            <p className="text-xs text-muted-foreground uppercase tracking-wide font-medium">Vendas necessárias</p>
            <p className="text-2xl font-bold text-foreground mt-1">{vendasNecessarias.toLocaleString("pt-BR")}</p>
            <p className="text-xs text-muted-foreground">para atingir a meta</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4 pb-3 px-4">
            <p className="text-xs text-muted-foreground uppercase tracking-wide font-medium">Vendas por dia</p>
            <p className="text-2xl font-bold text-foreground mt-1">{vendasPorDia}</p>
            <p className="text-xs text-muted-foreground">{diasRestantes} dias restantes no mês</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4 pb-3 px-4">
            <p className="text-xs text-muted-foreground uppercase tracking-wide font-medium">Crescimento necessário</p>
            <p className={`text-2xl font-bold mt-1 ${Number(crescimentoNecessario) > 0 ? "text-destructive" : "text-[hsl(142,71%,38%)]"}`}>
              {crescimentoNecessario !== "—" ? `${crescimentoNecessario}%` : "—"}
            </p>
            <p className="text-xs text-muted-foreground">vs. atual ({fmt(realizado.faturamento_bruto)})</p>
          </CardContent>
        </Card>
      </div>

      {/* Ticket médio atual */}
      <Card>
        <CardContent className="pt-4 pb-3 px-4">
          <p className="text-xs text-muted-foreground uppercase tracking-wide font-medium mb-2">Referência atual (mês corrente)</p>
          <div className="flex flex-wrap gap-6 text-sm">
            <div>
              <span className="text-muted-foreground">Faturamento: </span>
              <span className="font-semibold text-foreground">{fmt(realizado.faturamento_bruto)}</span>
            </div>
            <div>
              <span className="text-muted-foreground">Ticket médio: </span>
              <span className="font-semibold text-foreground">{fmt(realizado.ticket_medio)}</span>
            </div>
            <div>
              <span className="text-muted-foreground">Vendas: </span>
              <span className="font-semibold text-foreground">{realizado.qtd_vendas}</span>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

// ── Main ───────────────────────────────────────────────────
export default function Metas() {
  const { usuario, loading } = useAuth();

  const [metas, setMetas] = useState<Meta[]>([]);
  const [realizado, setRealizado] = useState<DadosRealizados | null>(null);
  const [loadingData, setLoadingData] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingMeta, setEditingMeta] = useState<Meta | undefined>(undefined);
  const [activeTab, setActiveTab] = useState("metas");

  const hoje = new Date();
  const inicioMes = startOfMonth(hoje);
  const fimMes = endOfMonth(hoje);
  const diasPassados = differenceInDays(hoje, inicioMes) + 1;
  const totalDias = differenceInDays(fimMes, inicioMes) + 1;

  const fetchDados = useCallback(async () => {
    setLoadingData(true);
    try {
      const inicioStr = format(inicioMes, "yyyy-MM-dd");
      const fimStr = format(fimMes, "yyyy-MM-dd");
      const inicioISO = inicioMes.toISOString();
      const fimISO = new Date(fimStr + "T23:59:59").toISOString();

      const [metasRes, vendasRes, custosRes, perdasRes, fixosRes, variaveisRes, configRes, comandasRes] = await Promise.all([
        supabase.from("metas_financeiras" as any).select("*").eq("ativo", true).order("created_at", { ascending: false }),
        supabase.from("pagamentos").select("valor, criado_em").gte("criado_em", inicioISO).lte("criado_em", fimISO),
        supabase.from("produto_insumos").select("quantidade_usada, insumos(custo_unitario_atual)"),
        supabase.from("perdas").select("valor_total_custo, created_at").gte("created_at", inicioISO).lte("created_at", fimISO),
        supabase.from("gastos_fixos").select("valor").eq("ativo", true),
        supabase.from("gastos_variaveis").select("valor, data_referencia").gte("data_referencia", inicioStr).lte("data_referencia", fimStr),
        supabase.from("configuracoes_financeiras").select("tipo_imposto, percentual_imposto, valor_das").limit(1).single(),
        supabase.from("comandas").select("valor_total, created_at, status").gte("created_at", inicioISO).lte("created_at", fimISO).eq("status", "fechada"),
      ]);

      setMetas((metasRes.data ?? []) as unknown as Meta[]);

      // Faturamento bruto = soma dos pagamentos
      const pagamentos = vendasRes.data ?? [];
      const faturamentoBruto = pagamentos.reduce((s: number, p: any) => s + Number(p.valor ?? 0), 0);

      // Qtd vendas = comandas fechadas
      const comandas = comandasRes.data ?? [];
      const qtdVendas = comandas.length;
      const ticketMedio = qtdVendas > 0 ? faturamentoBruto / qtdVendas : 0;

      // Perdas
      const perdas = perdasRes.data ?? [];
      const totalPerdas = perdas.reduce((s: number, p: any) => s + Number(p.valor_total_custo ?? 0), 0);

      // Gastos
      const totalFixos = (fixosRes.data ?? []).reduce((s: number, g: any) => s + Number(g.valor ?? 0), 0);
      const totalVariaveis = (variaveisRes.data ?? []).reduce((s: number, g: any) => s + Number(g.valor ?? 0), 0);

      // Imposto
      const cfg = configRes.data as any;
      const tipoImposto = cfg?.tipo_imposto ?? null;
      const pctImposto = Number(cfg?.percentual_imposto ?? 0);
      const valDas = Number(cfg?.valor_das ?? 0);
      let totalImposto = 0;
      if (tipoImposto === "percentual") totalImposto = (faturamentoBruto * pctImposto) / 100;
      else if (tipoImposto === "fixo") totalImposto = valDas;

      const lucroLiquido = faturamentoBruto - totalImposto - totalFixos - totalVariaveis - totalPerdas;

      // Faturamento dia a dia (usando pagamentos)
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

      // Mês anterior para comparativo
      const mesAnterior = subMonths(hoje, 1);
      const inicioMesAnt = startOfMonth(mesAnterior).toISOString();
      const fimMesAnt = endOfMonth(mesAnterior).toISOString();
      // (apenas para referência interna)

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
    const { error } = await supabase
      .from("metas_financeiras" as any)
      .update({ ativo: !meta.ativo })
      .eq("id", meta.id);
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

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <p className="text-muted-foreground">Carregando...</p>
      </div>
    );
  }
  if (!usuario) return <Navigate to="/login" replace />;

  // Projeção linear para meta de faturamento bruto ativa do mês
  const metaMensal = metas.find(m => m.tipo === "faturamento_bruto" && m.periodo === "mensal" && m.ativo);
  const mediadiaria = realizado && diasPassados > 0 ? realizado.faturamento_bruto / diasPassados : 0;
  const projecaoFat = mediadiaria * totalDias;
  const pctMeta = metaMensal && realizado ? Math.min((realizado.faturamento_bruto / metaMensal.valor_meta) * 100, 100) : 0;

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="border-b px-4 py-3 flex items-center gap-3 sticky top-0 bg-background z-10">
        <Link to="/">
          <Button variant="ghost" size="icon">
            <ArrowLeft className="h-4 w-4" />
          </Button>
        </Link>
        <div className="flex-1 min-w-0">
          <h1 className="text-lg font-bold text-foreground leading-none">Metas & Projeção</h1>
          <p className="text-xs text-muted-foreground mt-0.5">
            {format(inicioMes, "MMMM 'de' yyyy", { locale: ptBR })}
          </p>
        </div>
        <Button variant="ghost" size="icon" onClick={fetchDados} disabled={loadingData}>
          <RefreshCw className={`h-4 w-4 ${loadingData ? "animate-spin" : ""}`} />
        </Button>
      </header>

      <div className="max-w-3xl mx-auto p-4 space-y-5">

        {/* Loading state */}
        {loadingData && !realizado && (
          <div className="flex items-center justify-center py-16">
            <RefreshCw className="h-6 w-6 animate-spin text-muted-foreground" />
          </div>
        )}

        {realizado && (
          <>
            {/* ── Card resumo do mês ── */}
            <Card className="border-primary/20 bg-primary/5">
              <CardContent className="pt-4 pb-4 px-4">
                <div className="flex items-center gap-2 mb-3">
                  <BarChart3 className="h-4 w-4 text-primary" />
                  <p className="text-sm font-semibold text-foreground">Visão do Mês Atual</p>
                  <Badge variant="outline" className="text-xs ml-auto">Dia {diasPassados}/{totalDias}</Badge>
                </div>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  <div>
                    <p className="text-xs text-muted-foreground">Faturamento</p>
                    <p className="text-base font-bold text-foreground">{fmt(realizado.faturamento_bruto)}</p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Projeção final</p>
                    <p className="text-base font-bold text-[hsl(217,91%,60%)]">{fmt(projecaoFat)}</p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Lucro líquido</p>
                    <p className={`text-base font-bold ${realizado.lucro_liquido >= 0 ? "text-[hsl(142,71%,38%)]" : "text-destructive"}`}>
                      {fmt(realizado.lucro_liquido)}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Ticket médio</p>
                    <p className="text-base font-bold text-foreground">{fmt(realizado.ticket_medio)}</p>
                  </div>
                </div>

                {metaMensal && (
                  <div className="mt-3 space-y-1.5">
                    <div className="flex justify-between text-xs">
                      <span className="text-muted-foreground">Meta de faturamento: {fmt(metaMensal.valor_meta)}</span>
                      <span className="font-semibold">{fmtPct(pctMeta)}</span>
                    </div>
                    <Progress value={pctMeta} className="h-2" />
                  </div>
                )}
              </CardContent>
            </Card>

            {/* ── Alerta banner se tem meta mensal ── */}
            {metaMensal && (
              <AlertaBanner
                pct={pctMeta}
                projecao={projecaoFat}
                meta={metaMensal.valor_meta}
              />
            )}

            {/* ── Tabs ── */}
            <Tabs value={activeTab} onValueChange={setActiveTab}>
              <TabsList className="grid grid-cols-3 w-full">
                <TabsTrigger value="metas">Metas</TabsTrigger>
                <TabsTrigger value="projecao">Projeção</TabsTrigger>
                <TabsTrigger value="simulador">Simulador</TabsTrigger>
              </TabsList>

              {/* ─── ABA: METAS ─── */}
              <TabsContent value="metas" className="space-y-4 mt-4">
                <div className="flex items-center justify-between">
                  <p className="text-sm font-medium text-muted-foreground">
                    {metas.length} meta{metas.length !== 1 ? "s" : ""} ativa{metas.length !== 1 ? "s" : ""}
                  </p>
                  <Button size="sm" className="gap-1.5" onClick={() => { setEditingMeta(undefined); setModalOpen(true); }}>
                    <Plus className="h-4 w-4" /> Nova Meta
                  </Button>
                </div>

                {metas.length === 0 ? (
                  <Card>
                    <CardContent className="py-12 text-center space-y-3">
                      <Target className="h-8 w-8 mx-auto text-muted-foreground" />
                      <p className="text-sm font-medium text-foreground">Nenhuma meta criada</p>
                      <p className="text-xs text-muted-foreground">Crie metas para acompanhar seu progresso financeiro.</p>
                      <Button size="sm" className="gap-1.5 mt-2" onClick={() => { setEditingMeta(undefined); setModalOpen(true); }}>
                        <Plus className="h-4 w-4" /> Criar primeira meta
                      </Button>
                    </CardContent>
                  </Card>
                ) : (
                  <div className="space-y-3">
                    {metas.map(meta => (
                      <div key={meta.id} className={meta.ativo ? "" : "opacity-60"}>
                        <MetaProgressCard meta={meta} realizado={realizado!} />
                        <div className="flex items-center justify-end gap-2 mt-1.5 px-1">
                          <Button variant="ghost" size="sm" className="h-7 gap-1 text-xs text-muted-foreground"
                            onClick={() => { setEditingMeta(meta); setModalOpen(true); }}>
                            <Edit2 className="h-3 w-3" /> Editar
                          </Button>
                          <Button variant="ghost" size="sm" className="h-7 gap-1 text-xs text-muted-foreground"
                            onClick={() => toggleAtivo(meta)}>
                            {meta.ativo ? <><Pause className="h-3 w-3" /> Pausar</> : <><Play className="h-3 w-3" /> Reativar</>}
                          </Button>
                          <Button variant="ghost" size="sm" className="h-7 gap-1 text-xs text-destructive"
                            onClick={() => deleteMeta(meta.id)}>
                            <Trash2 className="h-3 w-3" /> Remover
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </TabsContent>

              {/* ─── ABA: PROJEÇÃO ─── */}
              <TabsContent value="projecao" className="space-y-4 mt-4">
                {/* KPIs de projeção */}
                <div className="grid grid-cols-2 gap-3">
                  <Card>
                    <CardContent className="pt-4 pb-3 px-4">
                      <p className="text-xs text-muted-foreground uppercase tracking-wide font-medium">Média diária</p>
                      <p className="text-xl font-bold text-foreground mt-1">{fmt(mediadiaria)}</p>
                      <p className="text-xs text-muted-foreground">com base em {diasPassados} dias</p>
                    </CardContent>
                  </Card>
                  <Card>
                    <CardContent className="pt-4 pb-3 px-4">
                      <p className="text-xs text-muted-foreground uppercase tracking-wide font-medium">Projeção de faturamento</p>
                      <p className="text-xl font-bold text-[hsl(217,91%,60%)] mt-1">{fmt(projecaoFat)}</p>
                      <p className="text-xs text-muted-foreground">estimativa para {format(fimMes, "dd/MM")}</p>
                    </CardContent>
                  </Card>
                  <Card>
                    <CardContent className="pt-4 pb-3 px-4">
                      <p className="text-xs text-muted-foreground uppercase tracking-wide font-medium">Projeção de lucro líquido</p>
                      {(() => {
                        const margemPct = realizado.faturamento_bruto > 0
                          ? (realizado.lucro_liquido / realizado.faturamento_bruto) * 100
                          : 0;
                        const projecaoLucro = projecaoFat * (margemPct / 100);
                        return (
                          <>
                            <p className={`text-xl font-bold mt-1 ${projecaoLucro >= 0 ? "text-[hsl(142,71%,38%)]" : "text-destructive"}`}>
                              {fmt(projecaoLucro)}
                            </p>
                            <p className="text-xs text-muted-foreground">margem atual: {fmtPct(margemPct)}</p>
                          </>
                        );
                      })()}
                    </CardContent>
                  </Card>
                  {metaMensal && (
                    <Card>
                      <CardContent className="pt-4 pb-3 px-4">
                        <p className="text-xs text-muted-foreground uppercase tracking-wide font-medium">
                          {projecaoFat >= metaMensal.valor_meta ? "Superará a meta em" : "Faltará na meta"}
                        </p>
                        <p className={`text-xl font-bold mt-1 ${projecaoFat >= metaMensal.valor_meta ? "text-[hsl(142,71%,38%)]" : "text-destructive"}`}>
                          {fmt(Math.abs(projecaoFat - metaMensal.valor_meta))}
                        </p>
                        <p className="text-xs text-muted-foreground">meta: {fmt(metaMensal.valor_meta)}</p>
                      </CardContent>
                    </Card>
                  )}
                </div>

                {/* Gráfico de faturamento diário */}
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm font-semibold">Faturamento Diário – {format(inicioMes, "MMMM", { locale: ptBR })}</CardTitle>
                  </CardHeader>
                  <CardContent className="px-2 pb-4">
                    <ResponsiveContainer width="100%" height={200}>
                      <LineChart data={realizado.faturamento_dia_a_dia} margin={{ top: 5, right: 10, left: 0, bottom: 5 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                        <XAxis dataKey="data" tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }} interval="preserveStartEnd" />
                        <YAxis tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }} tickFormatter={fmtShort} width={55} />
                        <Tooltip
                          formatter={(val: number) => [fmt(val), "Faturamento"]}
                          contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 8, fontSize: 12 }}
                        />
                        {metaMensal && (
                          <ReferenceLine
                            y={metaMensal.valor_meta / totalDias}
                            stroke="hsl(var(--primary))"
                            strokeDasharray="4 4"
                            label={{ value: "Meta/dia", position: "right", fontSize: 10, fill: "hsl(var(--primary))" }}
                          />
                        )}
                        <Line
                          type="monotone"
                          dataKey="valor"
                          stroke="hsl(var(--primary))"
                          strokeWidth={2}
                          dot={{ r: 2 }}
                          activeDot={{ r: 4 }}
                        />
                      </LineChart>
                    </ResponsiveContainer>
                  </CardContent>
                </Card>

                {/* Detalhamento financeiro */}
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm font-semibold">Resultado Financeiro do Mês</CardTitle>
                  </CardHeader>
                  <CardContent className="px-4 pb-4 space-y-2">
                    {[
                      { label: "Faturamento bruto", val: realizado.faturamento_bruto, positive: true },
                      { label: "Imposto estimado", val: -realizado.total_imposto, positive: false },
                      { label: "Gastos fixos", val: -realizado.total_gastos_fixos, positive: false },
                      { label: "Gastos variáveis", val: -realizado.total_gastos_variaveis, positive: false },
                      { label: "Perdas registradas", val: -realizado.total_perdas, positive: false },
                    ].map(({ label, val }) => (
                      <div key={label} className="flex items-center justify-between py-1 border-b last:border-0">
                        <span className="text-sm text-muted-foreground">{label}</span>
                        <span className={`text-sm font-medium ${val >= 0 ? "text-foreground" : "text-muted-foreground"}`}>
                          {val >= 0 ? fmt(val) : `- ${fmt(Math.abs(val))}`}
                        </span>
                      </div>
                    ))}
                    <div className="flex items-center justify-between pt-2">
                      <span className="text-sm font-bold text-foreground">Lucro líquido</span>
                      <span className={`text-sm font-bold ${realizado.lucro_liquido >= 0 ? "text-[hsl(142,71%,38%)]" : "text-destructive"}`}>
                        {fmt(realizado.lucro_liquido)}
                      </span>
                    </div>
                  </CardContent>
                </Card>
              </TabsContent>

              {/* ─── ABA: SIMULADOR ─── */}
              <TabsContent value="simulador" className="mt-4">
                <SimuladorMeta realizado={realizado} />
              </TabsContent>
            </Tabs>
          </>
        )}
      </div>

      {/* Modal */}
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
