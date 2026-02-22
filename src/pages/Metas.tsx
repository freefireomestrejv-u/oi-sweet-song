import { useState, useEffect, useCallback } from "react";
import { useAuth } from "@/hooks/useAuth";
import { Navigate, Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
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
import { ptBR } from "date-fns/locale";
import {
  ArrowLeft, Target, TrendingUp, TrendingDown, DollarSign, ShoppingCart, Receipt,
  Plus, Edit2, Trash2, Pause, Play, AlertTriangle, CheckCircle2, Flame,
  RefreshCw, BarChart3, Zap, Wallet
} from "lucide-react";

// ── Helpers ────────────────────────────────────────────────────────────────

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

// ── Design System ──────────────────────────────────────────────────────────

const CardOS = ({ children, className = "", variant = "dark" }: { children: React.ReactNode; className?: string; variant?: "dark" | "green" | "outline" }) => {
  const variants = {
    dark: "bg-[#141414] border border-white/5 text-white",
    green: "bg-[#a3e635] text-zinc-950",
    outline: "bg-transparent border border-white/10 text-white",
  };
  return (
    <div className={`rounded-[2rem] p-6 flex flex-col relative overflow-hidden ${variants[variant]} ${className}`}>
      {children}
    </div>
  );
};

const ButtonOS = ({ children, variant = "default", size = "default", className = "", ...props }: any) => {
  const base = "inline-flex items-center justify-center font-bold transition-colors focus-visible:outline-none disabled:opacity-50 disabled:pointer-events-none rounded-full";
  const sizes: Record<string, string> = { default: "h-11 px-6 py-2", sm: "h-9 px-4 text-xs", icon: "h-10 w-10" };
  const variants: Record<string, string> = {
    default: "bg-[#a3e635] text-zinc-950 hover:bg-[#92cf2f]",
    outline: "border border-white/10 bg-transparent text-white hover:bg-white/5",
    ghost: "text-zinc-400 hover:text-white hover:bg-white/5",
    danger: "text-red-400 hover:text-red-300 hover:bg-red-500/10",
  };
  return (
    <button className={`${base} ${sizes[size]} ${variants[variant] ?? variants.default} ${className}`} {...props}>
      {children}
    </button>
  );
};

const InputOS = ({ className = "", ...props }: any) => (
  <input
    className={`flex h-12 w-full rounded-2xl border border-white/10 bg-[#0a0a0a] px-4 py-2 text-sm text-white focus:outline-none focus:border-[#a3e635] focus:ring-1 focus:ring-[#a3e635] transition-all ${className}`}
    {...props}
  />
);

const LabelOS = ({ children, className = "" }: { children: React.ReactNode; className?: string }) => (
  <label className={`text-xs font-bold uppercase tracking-wider text-zinc-500 mb-2 block ${className}`}>
    {children}
  </label>
);

const BadgeOS = ({ children, variant = "default" }: { children: React.ReactNode; variant?: "default" | "success" }) => {
  const variants = {
    default: "bg-white/10 text-zinc-300",
    success: "bg-[#a3e635]/20 text-[#a3e635] border border-[#a3e635]/30",
  };
  return (
    <span className={`px-3 py-1 text-xs font-bold rounded-full ${variants[variant]}`}>
      {children}
    </span>
  );
};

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
  const statusColor = isSuccess ? "text-[#a3e635]" : isWarning ? "text-amber-400" : "text-white";
  const progressColor = isSuccess ? "bg-[#a3e635]" : isWarning ? "bg-amber-400" : "bg-zinc-600";

  return (
    <CardOS className="p-5">
      <div className="flex items-start justify-between gap-2 mb-6">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-2xl bg-[#a3e635]/10 border border-[#a3e635]/20">
            <Icon className="h-5 w-5 text-[#a3e635]" />
          </div>
          <div>
            <p className="text-xs font-bold text-zinc-500 uppercase tracking-widest">{TIPO_META_LABELS[meta.tipo]}</p>
            {meta.descricao && <p className="text-sm text-zinc-300 font-medium mt-0.5">{meta.descricao}</p>}
          </div>
        </div>
        <BadgeOS variant={meta.ativo ? "success" : "default"}>{PERIODO_LABELS[meta.periodo]}</BadgeOS>
      </div>

      <div className="space-y-3">
        <div className="flex items-end justify-between">
          <span className={`text-3xl font-extrabold tracking-tight ${statusColor}`}>{display}</span>
          <span className="text-sm font-medium text-zinc-500 mb-1">de {metaDisplay}</span>
        </div>
        <div className="relative h-2.5 w-full overflow-hidden rounded-full bg-white/5 border border-white/5">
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
    <div className="rounded-[1.5rem] border border-[#a3e635]/30 bg-[#a3e635]/10 p-4 flex items-center gap-3">
      <CheckCircle2 className="h-5 w-5 text-[#a3e635] shrink-0" />
      <p className="text-sm text-[#a3e635] font-bold">🎉 Meta atingida! Parabéns, continue assim!</p>
    </div>
  );
  if (projecao >= meta) return (
    <div className="rounded-[1.5rem] border border-amber-400/30 bg-amber-400/10 p-4 flex items-center gap-3">
      <Flame className="h-5 w-5 text-amber-400 shrink-0" />
      <p className="text-sm text-zinc-200"><strong className="text-amber-400">🔥 Ótimo ritmo!</strong> Se continuar assim, ultrapassará a meta (projeção: {fmt(projecao)}).</p>
    </div>
  );
  if (pct >= 70) return (
    <div className="rounded-[1.5rem] border border-amber-400/30 bg-amber-400/10 p-4 flex items-center gap-3">
      <AlertTriangle className="h-5 w-5 text-amber-400 shrink-0" />
      <p className="text-sm text-zinc-200"><strong className="text-amber-400">⚠️ Atenção:</strong> A projeção indica que não atingirá a meta. Faltam {fmt(meta - projecao)}.</p>
    </div>
  );
  return (
    <div className="rounded-[1.5rem] border border-red-500/30 bg-red-500/10 p-4 flex items-center gap-3">
      <TrendingDown className="h-5 w-5 text-red-400 shrink-0" />
      <p className="text-sm text-zinc-200"><strong className="text-red-400">🧯 Abaixo da meta.</strong> Projeção atual é de {fmt(projecao)} — {fmt(meta - projecao)} abaixo do objetivo.</p>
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
  const fimMes = format(endOfMonth(new Date()), "yyyy-MM-dd");
  const [tipo, setTipo] = useState(meta?.tipo ?? "faturamento_bruto");
  const [valorMeta, setValorMeta] = useState(meta?.valor_meta?.toString() ?? "");
  const [periodo, setPeriodo] = useState(meta?.periodo ?? "mensal");
  const [dataInicio, setDataInicio] = useState(meta?.data_inicio ?? format(startOfMonth(new Date()), "yyyy-MM-dd"));
  const [dataFim, setDataFim] = useState(meta?.data_fim ?? fimMes);
  const [descricao, setDescricao] = useState(meta?.descricao ?? "");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (periodo === "mensal") {
      setDataInicio(format(startOfMonth(new Date()), "yyyy-MM-dd"));
      setDataFim(format(endOfMonth(new Date()), "yyyy-MM-dd"));
    } else if (periodo === "semanal") {
      const d = new Date();
      const monday = new Date(d);
      monday.setDate(d.getDate() - d.getDay() + 1);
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
      <DialogContent className="max-w-sm border-zinc-800 bg-zinc-950 text-white sm:rounded-[2rem]">
        <DialogHeader>
          <DialogTitle className="text-white">{meta ? "Editar Meta" : "Nova Meta"}</DialogTitle>
        </DialogHeader>
        <div className="space-y-4 py-2">
          <div className="space-y-2">
            <LabelOS>Tipo de meta</LabelOS>
            <Select value={tipo} onValueChange={setTipo}>
              <SelectTrigger className="bg-zinc-900 border-zinc-800 text-white rounded-xl">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="bg-zinc-900 border-zinc-800 text-white">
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
              <SelectTrigger className="bg-zinc-900 border-zinc-800 text-white rounded-xl">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="bg-zinc-900 border-zinc-800 text-white">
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
          <Button variant="outline" onClick={onClose} disabled={saving} className="border-zinc-800 bg-transparent text-white hover:bg-zinc-900">Cancelar</Button>
          <Button onClick={handleSave} disabled={saving} className="bg-[#a3e635] text-black hover:bg-[#92cf2f] rounded-full font-bold">
            {saving ? "Salvando..." : "Salvar"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ── SimuladorMeta ──────────────────────────────────────────────────────────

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
    <div className="space-y-6">
      <div className="rounded-[1.5rem] border border-[#a3e635]/20 bg-[#a3e635]/5 p-4 flex items-start gap-3">
        <Zap className="h-5 w-5 text-[#a3e635] shrink-0 mt-0.5" />
        <p className="text-sm text-zinc-300 leading-relaxed">
          Simule cenários financeiros. Defina uma meta e ajuste o ticket médio para descobrir quantas vendas diárias precisará realizar.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <CardOS variant="outline" className="p-5">
          <LabelOS>Meta de faturamento (R$)</LabelOS>
          <InputOS type="number" value={metaFaturamento} onChange={(e: any) => setMetaFaturamento(e.target.value)} className="text-xl font-bold" />
        </CardOS>
        <CardOS variant="outline" className="p-5">
          <LabelOS>Ticket médio projetado (R$)</LabelOS>
          <InputOS type="number" value={ticketSimulado} onChange={(e: any) => setTicketSimulado(e.target.value)} className="text-xl font-bold" />
        </CardOS>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <CardOS className="p-5">
          <p className="text-xs text-zinc-500 uppercase tracking-wider font-bold mb-1">Vendas Necessárias</p>
          <p className="text-4xl font-extrabold text-white">{vendasNecessarias.toLocaleString("pt-BR")}</p>
          <p className="text-xs font-medium text-zinc-500 mt-2">para atingir a meta total</p>
        </CardOS>
        <CardOS className="p-5 border border-[#a3e635]/20 bg-[#a3e635]/5">
          <p className="text-xs text-[#a3e635] uppercase tracking-wider font-bold mb-1">Ritmo Diário</p>
          <p className="text-4xl font-extrabold text-[#a3e635]">{vendasPorDia}</p>
          <p className="text-xs font-medium text-zinc-400 mt-2">{diasRestantes} dias restantes no mês</p>
        </CardOS>
        <CardOS className="p-5">
          <p className="text-xs text-zinc-500 uppercase tracking-wider font-bold mb-1">Crescimento Exigido</p>
          <p className={`text-4xl font-extrabold ${Number(crescimentoNecessario) > 0 ? "text-amber-400" : "text-[#a3e635]"}`}>
            {crescimentoNecessario !== "—" ? `${crescimentoNecessario}%` : "—"}
          </p>
          <p className="text-xs font-medium text-zinc-500 mt-2">vs. atual ({fmtShort(realizado.faturamento_bruto)})</p>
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

      const [metasRes, vendasRes, perdasRes, fixosRes, variaveisRes, configRes, comandasRes] = await Promise.all([
        supabase.from("metas_financeiras" as any).select("*").eq("ativo", true).order("created_at", { ascending: false }),
        supabase.from("pagamentos").select("valor, criado_em").gte("criado_em", inicioISO).lte("criado_em", fimISO),
        supabase.from("perdas").select("valor_total_custo, created_at").gte("created_at", inicioISO).lte("created_at", fimISO),
        supabase.from("gastos_fixos").select("valor").eq("ativo", true),
        supabase.from("gastos_variaveis").select("valor, data_referencia").gte("data_referencia", inicioStr).lte("data_referencia", fimStr),
        supabase.from("configuracoes_financeiras").select("tipo_imposto, percentual_imposto, valor_das").limit(1).single(),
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

      const cfg = configRes.data as any;
      const tipoImposto = cfg?.tipo_imposto ?? null;
      const pctImposto = Number(cfg?.percentual_imposto ?? 0);
      const valDas = Number(cfg?.valor_das ?? 0);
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

  if (loading) return (
    <div className="min-h-screen bg-[#0a0a0a] flex items-center justify-center">
      <RefreshCw className="h-8 w-8 animate-spin text-[#a3e635]" />
    </div>
  );
  if (!usuario) return <Navigate to="/login" replace />;

  const metaMensal = metas.find(m => m.tipo === "faturamento_bruto" && m.periodo === "mensal" && m.ativo);
  const mediadiaria = realizado && diasPassados > 0 ? realizado.faturamento_bruto / diasPassados : 0;
  const projecaoFat = mediadiaria * totalDias;
  const pctMeta = metaMensal && realizado ? Math.min((realizado.faturamento_bruto / metaMensal.valor_meta) * 100, 100) : 0;

  return (
    <div className="min-h-screen bg-[#0a0a0a] text-zinc-200 font-sans selection:bg-[#a3e635]/30 selection:text-[#a3e635] pb-20">

      {/* Header */}
      <header className="border-b border-white/5 bg-[#0a0a0a]/80 backdrop-blur-md sticky top-0 z-10 px-6 py-4 flex items-center gap-4">
        <Link to="/">
          <ButtonOS variant="outline" size="icon" className="h-10 w-10 shrink-0 border-white/10 rounded-xl">
            <ArrowLeft className="h-5 w-5" />
          </ButtonOS>
        </Link>
        <div className="flex-1 min-w-0">
          <h1 className="text-xl font-bold text-white tracking-tight">Metas & Projeção</h1>
          <p className="text-xs font-medium text-zinc-500 uppercase tracking-widest mt-0.5">
            {format(inicioMes, "MMMM 'de' yyyy", { locale: ptBR })}
          </p>
        </div>
        <ButtonOS variant="ghost" size="icon" onClick={fetchDados} disabled={loadingData} className="rounded-xl">
          <RefreshCw className={`h-5 w-5 ${loadingData ? "animate-spin" : ""}`} />
        </ButtonOS>
      </header>

      {loadingData && !realizado ? (
        <div className="flex items-center justify-center py-32">
          <RefreshCw className="h-8 w-8 animate-spin text-[#a3e635]" />
        </div>
      ) : realizado && (
        <main className="max-w-5xl mx-auto p-6 space-y-8">

          {/* Bento Grid */}
          <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
            <CardOS variant="green" className="md:col-span-2 justify-between min-h-[220px]">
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
                <div className="bg-[#92cf2f] px-3 py-1 rounded-full text-[10px] font-bold tracking-wider opacity-90 uppercase">Atual</div>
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

            <div className="md:col-span-3 grid grid-cols-2 gap-4">
              <CardOS className="justify-center">
                <div className="w-10 h-10 bg-[#a3e635]/10 rounded-2xl flex items-center justify-center mb-4 border border-[#a3e635]/20">
                  <TrendingUp className="h-5 w-5 text-[#a3e635]" />
                </div>
                <p className="text-xs font-bold text-zinc-500 uppercase tracking-widest mb-1">Lucro Líquido</p>
                <p className={`text-2xl lg:text-3xl font-extrabold tracking-tight ${realizado.lucro_liquido >= 0 ? "text-white" : "text-red-400"}`}>
                  {fmt(realizado.lucro_liquido)}
                </p>
                <p className="text-xs font-medium text-zinc-600 mt-2">Após impostos e custos</p>
              </CardOS>
              <CardOS className="justify-center">
                <div className="w-10 h-10 bg-white/5 rounded-2xl flex items-center justify-center mb-4 border border-white/5">
                  <Receipt className="h-5 w-5 text-zinc-400" />
                </div>
                <p className="text-xs font-bold text-zinc-500 uppercase tracking-widest mb-1">Ticket Médio</p>
                <p className="text-2xl lg:text-3xl font-extrabold text-white tracking-tight">{fmt(realizado.ticket_medio)}</p>
                <p className="text-xs font-medium text-zinc-400 mt-2"><strong className="text-white">{realizado.qtd_vendas}</strong> pedidos no mês</p>
              </CardOS>
            </div>
          </div>

          {metaMensal && <AlertaBanner pct={pctMeta} projecao={projecaoFat} meta={metaMensal.valor_meta} />}

          {/* Tabs */}
          <div className="flex gap-2 border-b border-white/10 pb-4 overflow-x-auto">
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
                    ? "bg-[#a3e635] text-zinc-950"
                    : "bg-[#141414] text-zinc-400 hover:text-white hover:bg-white/5 border border-white/5"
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
                <p className="text-sm font-bold text-zinc-500 uppercase tracking-widest">
                  {metas.length} meta{metas.length !== 1 ? "s" : ""} ativa{metas.length !== 1 ? "s" : ""}
                </p>
                <ButtonOS size="sm" className="gap-2" onClick={() => { setEditingMeta(undefined); setModalOpen(true); }}>
                  <Plus className="h-4 w-4" /> Nova Meta
                </ButtonOS>
              </div>

              {metas.length === 0 ? (
                <CardOS className="py-16 items-center text-center border-dashed border-white/20">
                  <Target className="h-10 w-10 text-zinc-600 mb-4" />
                  <p className="text-lg font-bold text-white mb-2">Nenhuma meta criada</p>
                  <p className="text-sm text-zinc-500 mb-6">Defina objetivos financeiros para a sua unidade.</p>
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
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <CardOS className="p-5">
                  <p className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest mb-1">Média Diária</p>
                  <p className="text-2xl font-extrabold text-white mt-1">{fmt(mediadiaria)}</p>
                  <p className="text-[10px] font-bold text-zinc-600 uppercase tracking-wider mt-2">Em {diasPassados} dias</p>
                </CardOS>
                <CardOS className="p-5 border-[#a3e635]/20 bg-[#a3e635]/5">
                  <p className="text-[10px] font-bold text-[#a3e635] uppercase tracking-widest mb-1">Proj. Faturamento</p>
                  <p className="text-2xl font-extrabold text-[#a3e635] mt-1">{fmt(projecaoFat)}</p>
                  <p className="text-[10px] font-bold text-[#a3e635]/60 uppercase tracking-wider mt-2">Final do Mês</p>
                </CardOS>
                <CardOS className="p-5">
                  <p className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest mb-1">Proj. Lucro</p>
                  {(() => {
                    const margemPct = realizado.faturamento_bruto > 0 ? (realizado.lucro_liquido / realizado.faturamento_bruto) * 100 : 0;
                    const projecaoLucro = projecaoFat * (margemPct / 100);
                    return (
                      <>
                        <p className={`text-2xl font-extrabold mt-1 ${projecaoLucro >= 0 ? "text-white" : "text-red-400"}`}>{fmt(projecaoLucro)}</p>
                        <p className="text-[10px] font-bold text-zinc-600 uppercase tracking-wider mt-2">Margem: {fmtPct(margemPct)}</p>
                      </>
                    );
                  })()}
                </CardOS>
                {metaMensal && (
                  <CardOS className="p-5">
                    <p className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest mb-1">
                      {projecaoFat >= metaMensal.valor_meta ? "Superará a meta em" : "Faltará na meta"}
                    </p>
                    <p className={`text-2xl font-extrabold mt-1 ${projecaoFat >= metaMensal.valor_meta ? "text-[#a3e635]" : "text-amber-400"}`}>
                      {fmt(Math.abs(projecaoFat - metaMensal.valor_meta))}
                    </p>
                    <p className="text-[10px] font-bold text-zinc-600 uppercase tracking-wider mt-2">Meta: {fmtShort(metaMensal.valor_meta)}</p>
                  </CardOS>
                )}
              </div>

              <CardOS className="flex flex-col min-h-[300px] p-6">
                <div className="mb-6 flex justify-between items-end">
                  <div>
                    <h3 className="text-white font-extrabold text-xl tracking-tight">Faturamento Diário</h3>
                    <p className="text-zinc-500 text-sm font-medium mt-1">
                      {format(inicioMes, "MMMM", { locale: ptBR }).replace(/^\w/, c => c.toUpperCase())}
                    </p>
                  </div>
                </div>
                <div className="flex-1 w-full -ml-4">
                  <ResponsiveContainer width="100%" height={220}>
                    <LineChart data={realizado.faturamento_dia_a_dia} margin={{ top: 5, right: 10, left: 0, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" vertical={false} />
                      <XAxis dataKey="data" tick={{ fontSize: 10, fill: "#71717a", fontWeight: "bold" }} axisLine={false} tickLine={false} dy={10} />
                      <YAxis tick={{ fontSize: 10, fill: "#71717a", fontWeight: "bold" }} tickFormatter={fmtShort} axisLine={false} tickLine={false} width={50} />
                      <Tooltip
                        formatter={(val: number) => [fmt(val), "Faturamento"]}
                        contentStyle={{ background: "#141414", border: "1px solid rgba(255,255,255,0.1)", borderRadius: 16, fontSize: 12, color: "#fff", fontWeight: "bold" }}
                        itemStyle={{ color: "#a3e635", fontWeight: "900" }}
                      />
                      {metaMensal && (
                        <ReferenceLine
                          y={metaMensal.valor_meta / totalDias}
                          stroke="#a3e635" strokeDasharray="4 4" opacity={0.5}
                          label={{ value: "Meta/dia", position: "right", fontSize: 10, fill: "#a3e635", fontWeight: "bold" }}
                        />
                      )}
                      <Line type="monotone" dataKey="valor" stroke="#a3e635" strokeWidth={3} dot={false} activeDot={{ r: 6, fill: "#a3e635", stroke: "#0a0a0a", strokeWidth: 2 }} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </CardOS>

              <CardOS className="p-6">
                <h3 className="text-white font-extrabold text-lg tracking-tight mb-4">Resultado Financeiro Parcial</h3>
                <div className="space-y-3">
                  {[
                    { label: "Faturamento bruto", val: realizado.faturamento_bruto },
                    { label: "Imposto estimado", val: -realizado.total_imposto },
                    { label: "Gastos fixos", val: -realizado.total_gastos_fixos },
                    { label: "Gastos variáveis", val: -realizado.total_gastos_variaveis },
                    { label: "Perdas registradas", val: -realizado.total_perdas },
                  ].map(({ label, val }) => (
                    <div key={label} className="flex items-center justify-between py-2 border-b border-white/5 last:border-0">
                      <span className="text-sm font-bold text-zinc-400">{label}</span>
                      <span className={`text-sm font-extrabold ${val >= 0 ? "text-white" : "text-zinc-500"}`}>
                        {val >= 0 ? fmt(val) : `- ${fmt(Math.abs(val))}`}
                      </span>
                    </div>
                  ))}
                  <div className="flex items-center justify-between pt-4 mt-2 border-t border-white/10">
                    <span className="text-base font-extrabold text-white uppercase tracking-widest">Lucro Líquido</span>
                    <span className={`text-xl font-extrabold ${realizado.lucro_liquido >= 0 ? "text-[#a3e635]" : "text-red-400"}`}>
                      {fmt(realizado.lucro_liquido)}
                    </span>
                  </div>
                </div>
              </CardOS>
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
