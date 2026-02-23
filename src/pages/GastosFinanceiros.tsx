import { useState, useEffect, useCallback } from "react";
import { useAuth } from "@/hooks/useAuth";
import { Navigate, Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import {
  ArrowLeft, Plus, Pencil, Trash2, TrendingDown,
  History, AlertTriangle, Receipt, Percent, DollarSign,
  CheckCircle2, X, CalendarDays, Save, RefreshCw,
} from "lucide-react";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";

import { formatBRL } from "@/utils/format";
const fmt = formatBRL;

// ─── Helpers ──────────────────────────────────────────────────────────────────

function calcularCicloAtual(diaFechamento: number): { inicio: Date; fim: Date; label: string } {
  const hoje = new Date();
  const diaHoje = hoje.getDate();
  let inicio: Date;
  let fim: Date;

  if (diaHoje >= diaFechamento) {
    inicio = new Date(hoje.getFullYear(), hoje.getMonth(), diaFechamento);
    fim = new Date(hoje.getFullYear(), hoje.getMonth() + 1, diaFechamento - 1);
  } else {
    inicio = new Date(hoje.getFullYear(), hoje.getMonth() - 1, diaFechamento);
    fim = new Date(hoje.getFullYear(), hoje.getMonth(), diaFechamento - 1);
  }

  const label = `${format(inicio, "dd/MM", { locale: ptBR })} a ${format(fim, "dd/MM/yyyy", { locale: ptBR })}`;
  return { inicio, fim, label };
}

// ─── Types ────────────────────────────────────────────────────────────────────

type GastoFixo = {
  id: string;
  descricao: string;
  valor: number;
  observacao: string | null;
  ativo: boolean;
};

type GastoVariavel = {
  id: string;
  descricao: string;
  valor: number;
  observacao: string | null;
  data_referencia: string | null;
  created_at: string;
};

type ConfigFinanceira = {
  id: string;
  dia_fechamento: number;
  tipo_imposto: string | null;
  percentual_imposto: number;
  valor_das: number;
};

// ─── Design System ────────────────────────────────────────────────────────────

const CardOS = ({
  children, className = "", variant = "dark", onClick,
}: {
  children: React.ReactNode; className?: string;
  variant?: "dark" | "green" | "dashed" | "danger"; onClick?: () => void;
}) => {
  const variants = {
    dark:   "bg-[#141414] border border-white/5 text-white",
    green:  "bg-[#a3e635] text-zinc-950",
    dashed: "bg-transparent border border-dashed border-white/20 text-white hover:bg-white/5 transition-colors",
    danger: "bg-red-500/10 border border-red-500/20 text-white",
  };
  return (
    <div onClick={onClick} className={`rounded-[2rem] p-6 flex flex-col relative overflow-hidden ${variants[variant]} ${className}`}>
      {children}
    </div>
  );
};

const ButtonOS = ({ children, variant = "default", size = "default", className = "", ...props }: any) => {
  const base = "inline-flex items-center justify-center font-bold transition-all focus-visible:outline-none disabled:opacity-50 disabled:pointer-events-none rounded-full";
  const sizes: Record<string, string> = { default: "h-12 px-6 py-2 text-sm", sm: "h-9 px-4 text-xs", icon: "h-10 w-10" };
  const variants: Record<string, string> = {
    default: "bg-[#a3e635] text-zinc-950 hover:bg-[#92cf2f] shadow-[0_0_15px_rgba(163,230,53,0.2)]",
    outline: "border border-white/10 bg-transparent text-white hover:bg-white/5",
    ghost:   "text-zinc-400 hover:text-white hover:bg-white/5",
    danger:  "bg-red-500 text-white hover:bg-red-600",
  };
  return <button className={`${base} ${sizes[size]} ${variants[variant] ?? variants.default} ${className}`} {...props}>{children}</button>;
};

const InputOS = ({ className = "", ...props }: any) => (
  <input className={`flex h-12 w-full rounded-2xl border border-white/10 bg-[#0a0a0a] px-4 py-2 text-sm font-bold text-white focus:outline-none focus:border-[#a3e635] focus:ring-1 focus:ring-[#a3e635] transition-all ${className}`} {...props} />
);

const TextareaOS = ({ className = "", ...props }: any) => (
  <textarea className={`flex w-full rounded-2xl border border-white/10 bg-[#0a0a0a] px-4 py-3 text-sm font-medium text-white focus:outline-none focus:border-[#a3e635] focus:ring-1 focus:ring-[#a3e635] transition-all resize-none ${className}`} {...props} />
);

const LabelOS = ({ children, className = "" }: { children: React.ReactNode; className?: string }) => (
  <label className={`text-[10px] font-bold uppercase tracking-widest text-zinc-500 mb-2 block ${className}`}>{children}</label>
);

const BadgeOS = ({ children, variant = "default", className = "" }: { children: React.ReactNode; variant?: string; className?: string }) => {
  const variants: Record<string, string> = {
    default: "bg-white/10 text-zinc-300",
    success: "bg-[#a3e635]/20 text-[#a3e635] border border-[#a3e635]/30",
    danger:  "bg-red-500/20 text-red-400 border border-red-500/30",
  };
  return <span className={`px-2.5 py-1 text-[10px] uppercase tracking-widest font-bold rounded-md ${variants[variant] ?? variants.default} ${className}`}>{children}</span>;
};

const ModalOS = ({
  open, onClose, title, children, footer, headerIcon: HeaderIcon,
}: {
  open: boolean; onClose: () => void; title: string;
  children: React.ReactNode; footer?: React.ReactNode; headerIcon?: React.ElementType;
}) => {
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
        {footer && <div className="p-6 border-t border-white/5 bg-black/20 flex flex-col sm:flex-row justify-end gap-3 shrink-0">{footer}</div>}
      </div>
    </div>
  );
};

const SwitchOS = ({ checked, onCheckedChange }: { checked: boolean; onCheckedChange: (v: boolean) => void }) => (
  <button type="button" role="switch" aria-checked={checked} onClick={() => onCheckedChange(!checked)}
    className={`w-12 h-6 rounded-full transition-colors relative flex items-center px-1 shrink-0 ${checked ? "bg-[#a3e635]" : "bg-white/10"}`}>
    <span className={`w-4 h-4 bg-white rounded-full transition-transform shadow-sm ${checked ? "translate-x-6" : "translate-x-0"}`} />
  </button>
);

// ─── Modal Gasto Fixo ─────────────────────────────────────────────────────────

function ModalGastoFixo({
  open, onClose, inicial, onSave,
}: { open: boolean; onClose: () => void; inicial?: GastoFixo | null; onSave: () => void }) {
  const { usuario } = useAuth();
  const [descricao, setDescricao] = useState(inicial?.descricao ?? "");
  const [valor, setValor] = useState(inicial ? String(inicial.valor) : "");
  const [observacao, setObservacao] = useState(inicial?.observacao ?? "");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      setDescricao(inicial?.descricao ?? "");
      setValor(inicial ? String(inicial.valor) : "");
      setObservacao(inicial?.observacao ?? "");
    }
  }, [open, inicial]);

  const handleSave = async () => {
    if (!descricao.trim()) { toast.error("Informe o nome do gasto."); return; }
    const v = parseFloat(valor.replace(",", "."));
    if (isNaN(v) || v <= 0) { toast.error("Informe um valor válido."); return; }
    setSaving(true);
    try {
      if (inicial) {
        const { error } = await supabase.from("gastos_fixos").update({ descricao: descricao.trim(), valor: v, observacao: observacao.trim() || null } as any).eq("id", inicial.id);
        if (error) throw error;
        toast.success("Gasto fixo atualizado.");
      } else {
        const { error } = await supabase.from("gastos_fixos").insert({ estabelecimento_id: usuario!.estabelecimento_id, descricao: descricao.trim(), valor: v, observacao: observacao.trim() || null } as any);
        if (error) throw error;
        toast.success("Gasto fixo adicionado.");
      }
      onSave(); onClose();
    } catch (err: any) {
      toast.error(err.message ?? "Erro ao salvar.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalOS open={open} onClose={onClose} title={inicial ? "Editar Despesa Fixa" : "Nova Despesa Fixa"} headerIcon={CalendarDays}
      footer={
        <>
          <ButtonOS variant="ghost" onClick={onClose} disabled={saving}>Cancelar</ButtonOS>
          <ButtonOS onClick={handleSave} disabled={saving} className="sm:w-auto w-full">{saving ? "A Guardar..." : "Guardar Despesa"}</ButtonOS>
        </>
      }
    >
      <div className="space-y-4">
        <div className="space-y-2"><LabelOS>Nome da Despesa *</LabelOS><InputOS value={descricao} onChange={(e: any) => setDescricao(e.target.value)} placeholder="Ex: Renda, Eletricidade, Água..." /></div>
        <div className="space-y-2"><LabelOS>Valor Base Mensal (R$) *</LabelOS><InputOS value={valor} onChange={(e: any) => setValor(e.target.value)} placeholder="0.00" inputMode="decimal" className="text-xl font-bold" /></div>
        <div className="space-y-2"><LabelOS>Observações Adicionais</LabelOS><TextareaOS value={observacao} onChange={(e: any) => setObservacao(e.target.value)} placeholder="Opcional..." rows={3} /></div>
      </div>
    </ModalOS>
  );
}

// ─── Modal Gasto Variável ─────────────────────────────────────────────────────

function ModalGastoVariavel({
  open, onClose, inicial, onSave, dataReferencia,
}: { open: boolean; onClose: () => void; inicial?: GastoVariavel | null; onSave: () => void; dataReferencia: string }) {
  const { usuario } = useAuth();
  const [descricao, setDescricao] = useState(inicial?.descricao ?? "");
  const [valor, setValor] = useState(inicial ? String(inicial.valor) : "");
  const [observacao, setObservacao] = useState(inicial?.observacao ?? "");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      setDescricao(inicial?.descricao ?? "");
      setValor(inicial ? String(inicial.valor) : "");
      setObservacao(inicial?.observacao ?? "");
    }
  }, [open, inicial]);

  const handleSave = async () => {
    if (!descricao.trim()) { toast.error("Informe o nome do gasto."); return; }
    const v = parseFloat(valor.replace(",", "."));
    if (isNaN(v) || v <= 0) { toast.error("Informe um valor válido."); return; }
    setSaving(true);
    try {
      if (inicial) {
        const { error } = await supabase.from("gastos_variaveis").update({ descricao: descricao.trim(), valor: v, observacao: observacao.trim() || null } as any).eq("id", inicial.id);
        if (error) throw error;
        toast.success("Gasto atualizado.");
      } else {
        const { error } = await supabase.from("gastos_variaveis").insert({ estabelecimento_id: usuario!.estabelecimento_id, descricao: descricao.trim(), valor: v, observacao: observacao.trim() || null, data_referencia: dataReferencia } as any);
        if (error) throw error;
        toast.success("Gasto adicionado.");
      }
      onSave(); onClose();
    } catch (err: any) {
      toast.error(err.message ?? "Erro ao salvar.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalOS open={open} onClose={onClose} title={inicial ? "Editar Gasto Variável" : "Novo Gasto Variável"} headerIcon={TrendingDown}
      footer={
        <>
          <ButtonOS variant="ghost" onClick={onClose} disabled={saving}>Cancelar</ButtonOS>
          <ButtonOS onClick={handleSave} disabled={saving} className="sm:w-auto w-full">{saving ? "A Guardar..." : "Registar Gasto"}</ButtonOS>
        </>
      }
    >
      <div className="space-y-4">
        <div className="space-y-2"><LabelOS>Designação do Gasto *</LabelOS><InputOS value={descricao} onChange={(e: any) => setDescricao(e.target.value)} placeholder="Ex: Reparação de Equipamento..." /></div>
        <div className="space-y-2"><LabelOS>Valor Pago (R$) *</LabelOS><InputOS value={valor} onChange={(e: any) => setValor(e.target.value)} placeholder="0.00" inputMode="decimal" className="text-xl font-bold" /></div>
        <div className="space-y-2"><LabelOS>Observações Adicionais</LabelOS><TextareaOS value={observacao} onChange={(e: any) => setObservacao(e.target.value)} placeholder="Opcional..." rows={3} /></div>
        <p className="text-[10px] text-zinc-500 font-bold uppercase tracking-widest">Registado em: {format(new Date(), "dd/MM/yyyy 'às' HH:mm", { locale: ptBR })}</p>
      </div>
    </ModalOS>
  );
}

// ─── Aba Imposto ──────────────────────────────────────────────────────────────

function AbaImposto({ config, faturamentoCiclo, onSave }: { config: ConfigFinanceira | null; faturamentoCiclo: number; onSave: () => void }) {
  const { usuario } = useAuth();
  const [tipoSelecionado, setTipoSelecionado] = useState<"fixo" | "percentual" | null>(null);
  const [valorDas, setValorDas] = useState("");
  const [percentual, setPercentual] = useState("");
  const [saving, setSaving] = useState(false);
  const [editando, setEditando] = useState(false);

  useEffect(() => {
    if (config?.tipo_imposto === "fixo") { setTipoSelecionado("fixo"); setValorDas(String(config.valor_das ?? "")); }
    else if (config?.tipo_imposto === "percentual") { setTipoSelecionado("percentual"); setPercentual(String(config.percentual_imposto ?? "")); }
  }, [config]);

  const handleSalvar = async () => {
    if (!tipoSelecionado) { toast.error("Selecione um tipo de imposto."); return; }
    if (tipoSelecionado === "fixo") {
      const v = parseFloat(valorDas.replace(",", "."));
      if (isNaN(v) || v <= 0) { toast.error("Informe um valor válido para o DAS."); return; }
    } else {
      const v = parseFloat(percentual.replace(",", "."));
      if (isNaN(v) || v <= 0 || v > 100) { toast.error("Informe um percentual válido (0-100)."); return; }
    }
    setSaving(true);
    try {
      const updates: any = {
        tipo_imposto: tipoSelecionado,
        percentual_imposto: tipoSelecionado === "percentual" ? parseFloat(percentual.replace(",", ".")) : 0,
        valor_das: tipoSelecionado === "fixo" ? parseFloat(valorDas.replace(",", ".")) : 0,
      };
      if (config?.id) {
        const { error } = await supabase.from("configuracoes_financeiras").update(updates).eq("id", config.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from("configuracoes_financeiras").insert({ ...updates, estabelecimento_id: usuario!.estabelecimento_id, dia_fechamento: 1 } as any);
        if (error) throw error;
      }
      toast.success("Configuração de imposto salva.");
      setEditando(false);
      onSave();
    } catch (err: any) {
      toast.error(err.message ?? "Erro ao salvar.");
    } finally {
      setSaving(false);
    }
  };

  const impostoCalculado = config?.tipo_imposto === "percentual"
    ? faturamentoCiclo * ((config.percentual_imposto ?? 0) / 100)
    : config?.tipo_imposto === "fixo" ? (config.valor_das ?? 0) : 0;

  // Primeiro acesso
  if (!config?.tipo_imposto && !editando) {
    return (
      <div className="space-y-6 pt-4 max-w-xl mx-auto">
        <div className="text-center space-y-4 mb-8">
          <div className="w-16 h-16 bg-[#a3e635]/10 border border-[#a3e635]/20 rounded-3xl mx-auto flex items-center justify-center">
            <Receipt className="h-8 w-8 text-[#a3e635]" />
          </div>
          <div>
            <h2 className="text-2xl font-extrabold text-white tracking-tight">Regime de Imposto</h2>
            <p className="text-sm text-zinc-500 mt-2 font-medium">Configure como o imposto é calculado no seu estabelecimento para abater ao lucro líquido.</p>
          </div>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[
            { tipo: "fixo" as const, Icon: DollarSign, title: "Guia DAS Fixo", desc: "Simples Nacional — valor fixo pago todos os meses independente das vendas." },
            { tipo: "percentual" as const, Icon: Percent, title: "Porcentagem", desc: "Calculado dinamicamente sobre o faturamento bruto de cada ciclo." },
          ].map(({ tipo, Icon, title, desc }) => (
            <button key={tipo} onClick={() => { setTipoSelecionado(tipo); setEditando(true); }}
              className="rounded-[2rem] border border-white/10 bg-[#141414] hover:border-[#a3e635]/50 hover:bg-[#a3e635]/5 transition-all p-6 text-left space-y-4 group">
              <div className="w-12 h-12 rounded-2xl bg-white/5 flex items-center justify-center group-hover:bg-[#a3e635]/20 transition-colors">
                <Icon className="h-6 w-6 text-zinc-400 group-hover:text-[#a3e635]" />
              </div>
              <div>
                <p className="text-lg font-bold text-white mb-1">{title}</p>
                <p className="text-xs font-medium text-zinc-500 leading-relaxed">{desc}</p>
              </div>
            </button>
          ))}
        </div>
      </div>
    );
  }

  // Formulário
  if (editando || !config?.tipo_imposto) {
    return (
      <CardOS className="max-w-xl mx-auto space-y-6">
        <div className="flex items-center gap-3 mb-2">
          <ButtonOS variant="ghost" size="icon" className="h-10 w-10 shrink-0 bg-white/5" onClick={() => { setEditando(false); setTipoSelecionado(config?.tipo_imposto as any ?? null); }}>
            <ArrowLeft className="h-5 w-5 text-white" />
          </ButtonOS>
          <h2 className="text-lg font-bold text-white tracking-tight">{tipoSelecionado === "fixo" ? "Configurar DAS Fixo" : "Configurar Porcentagem"}</h2>
        </div>
        {tipoSelecionado === "fixo" ? (
          <div className="space-y-4">
            <div className="rounded-2xl border border-white/5 bg-black/20 p-4 text-sm font-medium text-zinc-400 leading-relaxed">Informe o valor mensal exato que paga na Guia DAS.</div>
            <div><LabelOS>Valor mensal (R$) *</LabelOS><InputOS value={valorDas} onChange={(e: any) => setValorDas(e.target.value)} placeholder="Ex: 250.00" inputMode="decimal" className="text-xl" /></div>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="rounded-2xl border border-white/5 bg-black/20 p-4 text-sm font-medium text-zinc-400 leading-relaxed">Informe o percentual de imposto que declara sobre o faturamento para calcularmos automaticamente.</div>
            <div>
              <LabelOS>Percentual sobre Faturamento (%) *</LabelOS>
              <div className="relative">
                <InputOS value={percentual} onChange={(e: any) => setPercentual(e.target.value)} placeholder="Ex: 8" inputMode="decimal" className="pr-12 text-xl" />
                <span className="absolute right-4 top-1/2 -translate-y-1/2 text-sm font-bold text-zinc-500">%</span>
              </div>
            </div>
          </div>
        )}
        <div className="flex gap-3 pt-4 border-t border-white/5">
          <ButtonOS variant="outline" onClick={() => setEditando(false)} className="flex-1">Cancelar</ButtonOS>
          <ButtonOS onClick={handleSalvar} disabled={saving} className="flex-1">{saving ? "A Guardar..." : "Guardar Regime"}</ButtonOS>
        </div>
      </CardOS>
    );
  }

  // Configurado
  return (
    <div className="space-y-4 max-w-3xl mx-auto">
      <CardOS className="flex-col sm:flex-row items-start sm:items-center justify-between gap-4 p-6">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 bg-[#a3e635]/10 border border-[#a3e635]/20 rounded-full flex items-center justify-center">
            {config.tipo_imposto === "fixo" ? <DollarSign className="h-5 w-5 text-[#a3e635]" /> : <Percent className="h-5 w-5 text-[#a3e635]" />}
          </div>
          <div>
            <div className="flex items-center gap-2">
              <p className="text-base font-extrabold text-white tracking-tight">{config.tipo_imposto === "fixo" ? "Guia Mensal Fixa" : "Taxa Variável (%)"}</p>
              <CheckCircle2 className="h-4 w-4 text-[#a3e635]" />
            </div>
            <p className="text-sm font-medium text-zinc-500 mt-0.5">
              {config.tipo_imposto === "fixo" ? `${fmt(config.valor_das)} deduzidos mensalmente` : `${config.percentual_imposto}% deduzidos ao faturamento bruto`}
            </p>
          </div>
        </div>
        <ButtonOS variant="outline" size="sm" className="gap-2 shrink-0 w-full sm:w-auto" onClick={() => setEditando(true)}>
          <Pencil className="h-3.5 w-3.5" /> Editar Configuração
        </ButtonOS>
      </CardOS>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <CardOS className="p-6">
          <div className="flex items-center gap-2 mb-6"><Receipt className="h-5 w-5 text-zinc-400" /><h3 className="text-base font-extrabold text-white tracking-tight">Projeção deste Ciclo</h3></div>
          {config.tipo_imposto === "percentual" ? (
            <div className="space-y-4">
              <div className="flex justify-between items-center text-sm border-b border-white/5 pb-3"><span className="font-bold text-zinc-500 uppercase tracking-widest text-[10px]">Faturação Base</span><span className="font-bold text-white">{fmt(faturamentoCiclo)}</span></div>
              <div className="flex justify-between items-center text-sm border-b border-white/5 pb-3"><span className="font-bold text-zinc-500 uppercase tracking-widest text-[10px]">Taxa Aplicada</span><span className="font-bold text-white">{config.percentual_imposto}%</span></div>
              <div className="flex justify-between items-center pt-2"><span className="font-extrabold text-white tracking-tight">Previsão a Pagar</span><span className="text-xl font-extrabold text-red-400">{fmt(impostoCalculado)}</span></div>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex justify-between items-center text-sm border-b border-white/5 pb-3"><span className="font-bold text-zinc-500 uppercase tracking-widest text-[10px]">Taxa Fixa DAS</span><span className="font-extrabold text-white">{fmt(config.valor_das)}</span></div>
              <div className="flex justify-between items-center pt-2"><span className="font-extrabold text-white tracking-tight">Previsão a Pagar</span><span className="text-xl font-extrabold text-red-400">{fmt(impostoCalculado)}</span></div>
            </div>
          )}
        </CardOS>
        <CardOS variant="dashed" className="p-6 justify-center bg-[#141414]/50 border-zinc-800">
          <AlertTriangle className="h-8 w-8 text-amber-400/80 mb-4" />
          <h4 className="text-sm font-bold text-white mb-2">Processamento</h4>
          <p className="text-xs font-medium text-zinc-500 leading-relaxed">As alterações feitas ao regime fiscal são marcadas para o futuro e aplicadas no <strong className="text-white">próximo fecho de ciclo</strong>, garantindo a integridade dos dados históricos do sistema.</p>
        </CardOS>
      </div>
    </div>
  );
}

// ─── Main Component ───────────────────────────────────────────────────────────

export default function GastosFinanceiros() {
  const { usuario, loading } = useAuth();
  const [activeTab, setActiveTab] = useState("gastos");

  const [config, setConfig] = useState<ConfigFinanceira | null>(null);
  const [fixos, setFixos] = useState<GastoFixo[]>([]);
  const [variaveis, setVariaveis] = useState<GastoVariavel[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [faturamentoCiclo, setFaturamentoCiclo] = useState(0);

  const [modalFixoOpen, setModalFixoOpen] = useState(false);
  const [editandoFixo, setEditandoFixo] = useState<GastoFixo | null>(null);
  const [modalVariavelOpen, setModalVariavelOpen] = useState(false);
  const [editandoVariavel, setEditandoVariavel] = useState<GastoVariavel | null>(null);
  const [deletandoVariavel, setDeletandoVariavel] = useState<GastoVariavel | null>(null);
  const [fechandoCiclo, setFechandoCiclo] = useState(false);
  const [confirmFechamento, setConfirmFechamento] = useState(false);

  const ciclo = config ? calcularCicloAtual(config.dia_fechamento) : null;
  const totalFixos = fixos.filter((f) => f.ativo).reduce((a, f) => a + f.valor, 0);
  const totalVariaveis = variaveis.reduce((a, v) => a + v.valor, 0);
  const totalGeral = totalFixos + totalVariaveis;

  const fetchData = useCallback(async () => {
    if (!usuario) return;
    setIsLoading(true);
    try {
      const estabId = usuario.estabelecimento_id;
      const [rConfig, rFixos, rVariaveis] = await Promise.all([
        supabase.from("configuracoes_financeiras").select("id, dia_fechamento, tipo_imposto, percentual_imposto, valor_das").eq("estabelecimento_id", estabId).maybeSingle(),
        supabase.from("gastos_fixos").select("id, descricao, valor, observacao, ativo").eq("estabelecimento_id", estabId).order("created_at", { ascending: true }),
        supabase.from("gastos_variaveis").select("id, descricao, valor, observacao, data_referencia, created_at").eq("estabelecimento_id", estabId).order("created_at", { ascending: false }),
      ]);

      if (rConfig.error) throw rConfig.error;
      if (rFixos.error) throw rFixos.error;
      if (rVariaveis.error) throw rVariaveis.error;

      let cfgData = rConfig.data as any;
      if (!cfgData) {
        const { data: newCfg, error: insertErr } = await supabase.from("configuracoes_financeiras").insert({ estabelecimento_id: estabId, dia_fechamento: 1 } as any).select("id, dia_fechamento, tipo_imposto, percentual_imposto, valor_das").single();
        if (insertErr) throw insertErr;
        cfgData = newCfg;
      }

      const cfg: ConfigFinanceira = {
        id: cfgData.id,
        dia_fechamento: cfgData.dia_fechamento ?? 1,
        tipo_imposto: cfgData.tipo_imposto ?? null,
        percentual_imposto: Number(cfgData.percentual_imposto ?? 0),
        valor_das: Number(cfgData.valor_das ?? 0),
      };
      setConfig(cfg);
      setFixos(((rFixos.data as any[]) ?? []).map((f) => ({ id: f.id, descricao: f.descricao, valor: Number(f.valor), observacao: f.observacao ?? null, ativo: f.ativo ?? true })));
      setVariaveis(((rVariaveis.data as any[]) ?? []).map((v) => ({ id: v.id, descricao: v.descricao, valor: Number(v.valor), observacao: v.observacao ?? null, data_referencia: v.data_referencia, created_at: v.created_at })));

      const cicloAtual = calcularCicloAtual(cfg.dia_fechamento);
      const { data: rFat } = await supabase.rpc("get_relatorio_resumo", {
        p_data_inicio: format(cicloAtual.inicio, "yyyy-MM-dd"),
        p_data_fim: format(cicloAtual.fim, "yyyy-MM-dd"),
      });
      setFaturamentoCiclo(Number((rFat as any[])?.[0]?.total_faturado ?? 0));
    } catch (err: any) {
      toast.error(err.message ?? "Erro ao carregar dados.");
    } finally {
      setIsLoading(false);
    }
  }, [usuario]);

  useEffect(() => { fetchData(); }, [fetchData]);

  const toggleFixoAtivo = async (fixo: GastoFixo) => {
    const { error } = await supabase.from("gastos_fixos").update({ ativo: !fixo.ativo } as any).eq("id", fixo.id);
    if (error) { toast.error(error.message); return; }
    setFixos((prev) => prev.map((f) => (f.id === fixo.id ? { ...f, ativo: !fixo.ativo } : f)));
    toast.success(fixo.ativo ? "Gasto inativado." : "Gasto reativado.");
  };

  const deletarVariavel = async () => {
    if (!deletandoVariavel) return;
    const { error } = await supabase.from("gastos_variaveis").delete().eq("id", deletandoVariavel.id);
    if (error) { toast.error(error.message); return; }
    setVariaveis((prev) => prev.filter((v) => v.id !== deletandoVariavel.id));
    toast.success("Gasto excluído.");
    setDeletandoVariavel(null);
  };

  const fecharCiclo = async () => {
    if (!ciclo || !usuario || !config) return;
    setFechandoCiclo(true);
    try {
      const { data, error } = await (supabase as any).rpc("fechar_ciclo_mensal", {
        p_estabelecimento_id: usuario.estabelecimento_id,
        p_data_inicio: format(ciclo.inicio, "yyyy-MM-dd"),
        p_data_fim: format(ciclo.fim, "yyyy-MM-dd"),
      });
      if (error) throw error;
      if (data?.sucesso === false) {
        toast.error(data?.erro ?? "Não foi possível fechar o ciclo.");
      } else {
        toast.success("Ciclo mensal fechado com sucesso! Histórico salvo.");
        fetchData();
      }
    } catch (err: any) {
      toast.error(err.message ?? "Erro ao fechar ciclo.");
    } finally {
      setFechandoCiclo(false);
      setConfirmFechamento(false);
    }
  };

  if (loading) return <div className="min-h-screen bg-[#0a0a0a] flex items-center justify-center text-zinc-500 font-bold uppercase tracking-widest">A Carregar...</div>;
  if (!usuario) return <Navigate to="/login" replace />;
  if (usuario.tipo !== "admin") return <Navigate to="/" replace />;

  const dataReferenciaHoje = format(new Date(), "yyyy-MM-dd");

  return (
    <div className="min-h-screen bg-[#0a0a0a] text-zinc-200 font-sans selection:bg-[#a3e635]/30 selection:text-[#a3e635] pb-20">

      {/* Header */}
      <header className="border-b border-white/5 bg-[#0a0a0a]/80 backdrop-blur-md sticky top-0 z-10 px-6 py-4 flex items-center gap-4">
        <Link to="/">
          <ButtonOS variant="outline" size="icon" className="h-10 w-10 shrink-0 border-white/10 rounded-xl"><ArrowLeft className="h-5 w-5" /></ButtonOS>
        </Link>
        <div className="flex-1 min-w-0">
          <h1 className="text-xl font-bold text-white tracking-tight flex items-center gap-2">
            Gestão Financeira
            {isLoading && <RefreshCw className="h-4 w-4 animate-spin text-[#a3e635]" />}
          </h1>
          {ciclo && <p className="text-[10px] font-bold text-[#a3e635] uppercase tracking-widest mt-0.5">Ciclo: {ciclo.label}</p>}
        </div>
        <Link to="/historico-financeiro" className="hidden sm:block">
          <ButtonOS variant="outline" size="sm" className="gap-2 border-white/10"><History className="h-4 w-4 text-zinc-400" /> Histórico Mensal</ButtonOS>
        </Link>
      </header>

      <main className="max-w-5xl mx-auto p-6 space-y-6">

        {isLoading && (
          <div className="flex items-center justify-center py-20">
            <RefreshCw className="h-8 w-8 animate-spin text-[#a3e635]" />
          </div>
        )}

        {!isLoading && <>
        {/* Tabs */}
        <div className="flex gap-2 border-b border-white/10 pb-6 overflow-x-auto">
          {[
            { id: "gastos", label: "Despesas & Custos", Icon: TrendingDown },
            { id: "imposto", label: "Regime Fiscal", Icon: Receipt },
          ].map(({ id, label, Icon }) => (
            <button key={id} onClick={() => setActiveTab(id)}
              className={`px-5 py-3 rounded-full text-sm font-bold transition-all whitespace-nowrap flex items-center gap-2 ${activeTab === id ? "bg-[#a3e635] text-zinc-950" : "bg-[#141414] text-zinc-400 hover:text-white hover:bg-white/5 border border-white/5"}`}>
              <Icon className="h-4 w-4" />
              {label}
              {id === "imposto" && !config?.tipo_imposto && <span className="w-2 h-2 rounded-full bg-red-500 animate-pulse ml-1" />}
            </button>
          ))}
        </div>

        {/* ── Aba Gastos ── */}
        {activeTab === "gastos" && (
          <div className="space-y-6">

            {/* Métricas */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <CardOS className="p-5 justify-center"><p className="text-[10px] text-zinc-500 uppercase tracking-widest font-bold mb-1">Total Fixos</p><p className="text-3xl font-extrabold text-white">{fmt(totalFixos)}</p></CardOS>
              <CardOS className="p-5 justify-center"><p className="text-[10px] text-zinc-500 uppercase tracking-widest font-bold mb-1">Total Variáveis</p><p className="text-3xl font-extrabold text-white">{fmt(totalVariaveis)}</p></CardOS>
              <CardOS variant="danger" className="p-5 justify-center"><p className="text-[10px] text-red-400/80 uppercase tracking-widest font-bold mb-1">Total Geral de Saídas</p><p className="text-3xl font-extrabold text-red-500">{fmt(totalGeral)}</p></CardOS>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Gastos Fixos */}
              <div className="bg-[#141414]/80 border border-zinc-800 rounded-[2rem] overflow-hidden flex flex-col">
                <div className="p-5 border-b border-white/5 flex justify-between items-center bg-[#141414]">
                  <div>
                    <h3 className="text-white font-extrabold tracking-tight">Despesas Fixas</h3>
                    <p className="text-[10px] text-zinc-500 uppercase tracking-widest font-bold mt-1">({fixos.filter(f => f.ativo).length} ativos)</p>
                  </div>
                  <ButtonOS size="sm" variant="outline" className="gap-1 rounded-xl h-8 px-3 border-white/10" onClick={() => { setEditandoFixo(null); setModalFixoOpen(true); }}>
                    <Plus className="h-3 w-3" /> Registar
                  </ButtonOS>
                </div>
                <div className="p-4 space-y-3 overflow-y-auto flex-1">
                  {fixos.length === 0 ? (
                    <p className="text-sm text-zinc-600 font-medium text-center py-6">Nenhuma despesa fixa criada.</p>
                  ) : fixos.map(f => (
                    <div key={f.id} className={`flex items-center justify-between gap-4 rounded-2xl border border-white/5 bg-black/20 p-4 transition-colors ${!f.ativo ? "opacity-40" : "hover:border-white/10"}`}>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1">
                          <span className="font-bold text-white truncate">{f.descricao}</span>
                          {!f.ativo && <BadgeOS variant="default" className="text-[8px] px-1.5 py-0">Desativado</BadgeOS>}
                        </div>
                        {f.observacao && <p className="text-xs font-medium text-zinc-500 truncate">{f.observacao}</p>}
                      </div>
                      <div className="flex flex-col items-end gap-2 shrink-0">
                        <span className="font-extrabold text-white">{fmt(f.valor)}</span>
                        <div className="flex items-center gap-2">
                          <button onClick={() => { setEditandoFixo(f); setModalFixoOpen(true); }} className="text-zinc-500 hover:text-white transition-colors"><Pencil className="h-4 w-4" /></button>
                          <div className="w-px h-3 bg-white/10 mx-1" />
                          <SwitchOS checked={f.ativo} onCheckedChange={() => toggleFixoAtivo(f)} />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Gastos Variáveis */}
              <div className="bg-[#141414]/80 border border-zinc-800 rounded-[2rem] overflow-hidden flex flex-col">
                <div className="p-5 border-b border-white/5 flex justify-between items-center bg-[#141414]">
                  <div>
                    <h3 className="text-white font-extrabold tracking-tight">Despesas Variáveis</h3>
                    <p className="text-[10px] text-zinc-500 uppercase tracking-widest font-bold mt-1">({variaveis.length} neste ciclo)</p>
                  </div>
                  <ButtonOS size="sm" variant="outline" className="gap-1 rounded-xl h-8 px-3 border-white/10" onClick={() => { setEditandoVariavel(null); setModalVariavelOpen(true); }}>
                    <Plus className="h-3 w-3" /> Registar
                  </ButtonOS>
                </div>
                <div className="p-4 space-y-3 overflow-y-auto flex-1">
                  {variaveis.length === 0 ? (
                    <p className="text-sm text-zinc-600 font-medium text-center py-6">Nenhum gasto extra neste ciclo.</p>
                  ) : variaveis.map(v => (
                    <div key={v.id} className="flex items-center justify-between gap-4 rounded-2xl border border-white/5 bg-black/20 p-4 hover:border-white/10 transition-colors">
                      <div className="flex-1 min-w-0">
                        <span className="font-bold text-white truncate block mb-1">{v.descricao}</span>
                        <div className="flex items-center gap-2">
                          {v.data_referencia && <span className="text-[10px] uppercase tracking-widest font-bold text-zinc-600 bg-white/5 px-2 py-0.5 rounded-md">{format(new Date(v.data_referencia), "dd/MM")}</span>}
                          {v.observacao && <span className="text-xs font-medium text-zinc-500 truncate">{v.observacao}</span>}
                        </div>
                      </div>
                      <div className="flex flex-col items-end gap-2 shrink-0">
                        <span className="font-extrabold text-white">{fmt(v.valor)}</span>
                        <div className="flex items-center gap-3">
                          <button onClick={() => { setEditandoVariavel(v); setModalVariavelOpen(true); }} className="text-zinc-500 hover:text-white transition-colors"><Pencil className="h-4 w-4" /></button>
                          <button onClick={() => setDeletandoVariavel(v)} className="text-red-500/70 hover:text-red-400 transition-colors"><Trash2 className="h-4 w-4" /></button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Fechar Ciclo */}
            <CardOS variant="dashed" className="flex-col sm:flex-row items-center gap-6 border-zinc-700 bg-black/40">
              <div className="w-12 h-12 rounded-full border border-amber-500/20 bg-amber-500/10 flex items-center justify-center shrink-0">
                <CalendarDays className="h-5 w-5 text-amber-500" />
              </div>
              <div className="flex-1 text-center sm:text-left">
                <h4 className="text-sm font-extrabold text-white mb-1 tracking-tight">Encerrar Período Contabilístico</h4>
                <p className="text-xs font-medium text-zinc-500 leading-relaxed max-w-2xl">Irá guardar o histórico exato do estado financeiro atual. Os <strong>gastos variáveis deste mês serão limpos</strong> para iniciar um novo ciclo, mas as despesas fixas manter-se-ão ativas.</p>
              </div>
              <ButtonOS variant="outline" className="shrink-0 border-white/10 w-full sm:w-auto mt-4 sm:mt-0" onClick={() => setConfirmFechamento(true)} disabled={fechandoCiclo}>
                {fechandoCiclo ? "A Processar..." : "Fechar Ciclo Atual"}
              </ButtonOS>
            </CardOS>
          </div>
        )}

        {/* ── Aba Imposto ── */}
        {activeTab === "imposto" && (
          <AbaImposto config={config} faturamentoCiclo={faturamentoCiclo} onSave={fetchData} />
        )}
        </>}
      </main>

      {/* Modals */}
      <ModalGastoFixo open={modalFixoOpen} onClose={() => { setModalFixoOpen(false); setEditandoFixo(null); }} inicial={editandoFixo} onSave={fetchData} />
      <ModalGastoVariavel open={modalVariavelOpen} onClose={() => { setModalVariavelOpen(false); setEditandoVariavel(null); }} inicial={editandoVariavel} onSave={fetchData} dataReferencia={dataReferenciaHoje} />

      <ModalOS open={!!deletandoVariavel} onClose={() => setDeletandoVariavel(null)} title="Apagar despesa variável?"
        footer={
          <>
            <ButtonOS variant="ghost" onClick={() => setDeletandoVariavel(null)}>Cancelar</ButtonOS>
            <ButtonOS variant="danger" onClick={deletarVariavel}>Apagar Permanentemente</ButtonOS>
          </>
        }
      >
        <p className="text-sm font-medium text-zinc-400 leading-relaxed">
          Tem a certeza que deseja eliminar o gasto <strong className="text-white">{deletandoVariavel?.descricao}</strong> no valor de <strong className="text-white">{fmt(deletandoVariavel?.valor ?? 0)}</strong>? Esta ação não pode ser desfeita.
        </p>
      </ModalOS>

      <ModalOS open={confirmFechamento} onClose={() => setConfirmFechamento(false)} title="Confirmar Fecho de Ciclo" headerIcon={AlertTriangle}
        footer={
          <>
            <ButtonOS variant="ghost" onClick={() => setConfirmFechamento(false)}>Cancelar</ButtonOS>
            <ButtonOS onClick={fecharCiclo} disabled={fechandoCiclo} className="sm:w-auto w-full gap-2">
              <Save className="h-4 w-4" /> {fechandoCiclo ? "A Guardar..." : "Encerrar Ciclo"}
            </ButtonOS>
          </>
        }
      >
        <div className="space-y-4">
          <p className="text-sm font-medium text-zinc-400 leading-relaxed">
            Vai criar um registo final para este ciclo com <strong>{fixos.filter(f => f.ativo).length} despesas fixas</strong> e <strong>{variaveis.length} despesas variáveis</strong> (Total: <span className="text-red-400 font-bold">{fmt(totalGeral)}</span>).
          </p>
          <div className="p-4 bg-amber-500/10 border border-amber-500/20 rounded-xl flex items-start gap-3">
            <AlertTriangle className="h-5 w-5 text-amber-500 shrink-0" />
            <p className="text-xs font-bold text-amber-500/90 leading-relaxed">⚠️ AÇÃO IRREVERSÍVEL: Este fecho irá eliminar permanentemente da visualização todos os gastos variáveis do ciclo corrente. Confirme que o mês efetivamente já terminou. Esta ação não pode ser desfeita.</p>
          </div>
        </div>
      </ModalOS>
    </div>
  );
}
