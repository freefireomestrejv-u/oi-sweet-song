import { useState, useEffect, useCallback } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/hooks/useAuth";
import { Navigate, Link, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { usePlano } from "@/hooks/usePlano";
import { useUnidades } from "@/hooks/useUnidades";
import { toast } from "sonner";
import {
  ArrowLeft, Plus, Pencil, Trash2, TrendingDown,
  History, AlertTriangle, Receipt, Percent, DollarSign,
  CheckCircle2, X, CalendarDays, Save, RefreshCw,
  FileText, Download, Info, Lock, ChevronDown, ChevronRight,
} from "lucide-react";
import { format } from "date-fns";
import { getDataBrasilia } from "@/utils/dataBrasilia";
import { ptBR } from "date-fns/locale";
import jsPDF from "jspdf";

import { formatBRL } from "@/utils/format";
import { CurrencyInput } from "@/components/ui/currency-input";
import { getCicloAtual } from "@/utils/cicloFinanceiro";
const fmt = formatBRL;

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
  tem_nota: boolean;
  cnpj_nota: string | null;
  info_adicional: string | null;
};

type ConfigFinanceira = {
  id: string;
  dia_fechamento: number;
  tipo_imposto: string | null;
  percentual_imposto: number;
  valor_das: number;
};

// ─── Design System (themed) ───────────────────────────────────────────────────
import { CardOS, ButtonOS, InputOS, TextareaOS, LabelOS, BadgeOS, ModalOS, SwitchOS } from "@/utils/themeDesignSystem";

// ─── Modal Gasto Fixo ─────────────────────────────────────────────────────────

function ModalGastoFixo({
  open, onClose, inicial, onSave,
}: { open: boolean; onClose: () => void; inicial?: GastoFixo | null; onSave: () => void }) {
  const { usuario } = useAuth();
  const { estabelecimentoAtivoId } = useUnidades();
  const estabId = estabelecimentoAtivoId ?? usuario?.estabelecimento_id;
  const [descricao, setDescricao] = useState(inicial?.descricao ?? "");
  const [valor, setValor] = useState(inicial?.valor ?? 0);
  const [observacao, setObservacao] = useState(inicial?.observacao ?? "");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      setDescricao(inicial?.descricao ?? "");
      setValor(inicial?.valor ?? 0);
      setObservacao(inicial?.observacao ?? "");
    }
  }, [open, inicial]);

  const handleSave = async () => {
    if (!descricao.trim()) { toast.error("Informe o nome do gasto."); return; }
    if (valor <= 0) { toast.error("Informe um valor válido."); return; }
    const v = valor;
    setSaving(true);
    try {
      if (inicial) {
        const { error } = await supabase.from("gastos_fixos").update({ descricao: descricao.trim(), valor: v, observacao: observacao.trim() || null } as any).eq("id", inicial.id);
        if (error) throw error;
        toast.success("Gasto mensal atualizado.");
      } else {
        const { error } = await supabase.from("gastos_fixos").insert({ estabelecimento_id: estabId!, descricao: descricao.trim(), valor: v, observacao: observacao.trim() || null } as any);
        if (error) throw error;
        toast.success("Gasto mensal adicionado.");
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
        <div className="space-y-2"><LabelOS>Valor Base Mensal (R$) *</LabelOS><CurrencyInput value={valor} onChange={setValor} className="text-xl font-bold" /></div>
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
  const { estabelecimentoAtivoId } = useUnidades();
  const estabId = estabelecimentoAtivoId ?? usuario?.estabelecimento_id;
  const [descricao, setDescricao] = useState(inicial?.descricao ?? "");
  const [valor, setValor] = useState(inicial?.valor ?? 0);
  const [observacao, setObservacao] = useState(inicial?.observacao ?? "");
  const [temNota, setTemNota] = useState(inicial?.tem_nota ?? false);
  const [cnpjNota, setCnpjNota] = useState(inicial?.cnpj_nota ?? "");
  const [infoAdicional, setInfoAdicional] = useState(inicial?.info_adicional ?? "");
  const [mostrarInfo, setMostrarInfo] = useState(!!(inicial?.info_adicional));
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      setDescricao(inicial?.descricao ?? "");
      setValor(inicial?.valor ?? 0);
      setObservacao(inicial?.observacao ?? "");
      setTemNota(inicial?.tem_nota ?? false);
      setCnpjNota(inicial?.cnpj_nota ?? "");
      setInfoAdicional(inicial?.info_adicional ?? "");
      setMostrarInfo(!!(inicial?.info_adicional));
    }
  }, [open, inicial]);

  const handleSave = async () => {
    if (!descricao.trim()) { toast.error("Informe o nome do gasto."); return; }
    if (valor <= 0) { toast.error("Informe um valor válido."); return; }
    const v = valor;
    setSaving(true);
    try {
      const payload: any = {
        descricao: descricao.trim(),
        valor: v,
        observacao: observacao.trim() || null,
        tem_nota: temNota,
        cnpj_nota: temNota && cnpjNota.trim() ? cnpjNota.trim() : null,
        info_adicional: temNota && infoAdicional.trim() ? infoAdicional.trim() : null,
      };
      if (inicial) {
        const { error } = await supabase.from("gastos_variaveis").update(payload).eq("id", inicial.id);
        if (error) throw error;
        toast.success("Gasto atualizado.");
      } else {
        const { error } = await supabase.from("gastos_variaveis").insert({ ...payload, estabelecimento_id: estabId!, data_referencia: dataReferencia });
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
    <ModalOS open={open} onClose={onClose} title={inicial ? "Editar Gasto do Dia a Dia" : "Novo Gasto do Dia a Dia"} headerIcon={TrendingDown}
      footer={
        <>
          <ButtonOS variant="ghost" onClick={onClose} disabled={saving}>Cancelar</ButtonOS>
          <ButtonOS onClick={handleSave} disabled={saving} className="sm:w-auto w-full">{saving ? "A Guardar..." : "Registar Gasto"}</ButtonOS>
        </>
      }
    >
      <div className="space-y-4">
        <div className="space-y-2"><LabelOS>Designação do Gasto *</LabelOS><InputOS value={descricao} onChange={(e: any) => setDescricao(e.target.value)} placeholder="Ex: Reparação de Equipamento..." /></div>
        <div className="space-y-2"><LabelOS>Valor Pago (R$) *</LabelOS><CurrencyInput value={valor} onChange={setValor} className="text-xl font-bold" /></div>
        <div className="space-y-2"><LabelOS>Observações Adicionais</LabelOS><TextareaOS value={observacao} onChange={(e: any) => setObservacao(e.target.value)} placeholder="Opcional..." rows={3} /></div>

        {/* Toggle Nota Fiscal */}
        <div className="rounded-2xl border border-border bg-muted/50 p-4 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <FileText className="h-4 w-4 text-muted-foreground" />
              <span className="text-sm font-bold text-foreground">Essa compra teve nota fiscal?</span>
            </div>
            <SwitchOS checked={temNota} onCheckedChange={setTemNota} />
          </div>

          {temNota && (
            <div className="space-y-3 pt-2 border-t border-border">
              <div className="space-y-2">
                <LabelOS>CNPJ do Fornecedor (opcional)</LabelOS>
                <InputOS value={cnpjNota} onChange={(e: any) => setCnpjNota(e.target.value)} placeholder="00.000.000/0000-00" />
              </div>
              {!mostrarInfo ? (
                <button type="button" onClick={() => setMostrarInfo(true)} className="flex items-center gap-1.5 text-xs font-bold text-primary hover:underline">
                  <Plus className="h-3 w-3" /> Adicionar informação extra
                </button>
              ) : (
                <div className="space-y-2">
                  <LabelOS>Informação Adicional</LabelOS>
                  <TextareaOS value={infoAdicional} onChange={(e: any) => setInfoAdicional(e.target.value)} placeholder="Número da NF, detalhes do fornecedor..." rows={2} />
                </div>
              )}
            </div>
          )}
        </div>

        <p className="text-[10px] text-muted-foreground font-bold uppercase tracking-widest">Registado em: {format(getDataBrasilia(), "dd/MM/yyyy 'às' HH:mm", { locale: ptBR })}</p>
      </div>
    </ModalOS>
  );
}

// ─── Aba Gastos com Notas ─────────────────────────────────────────────────────

function AbaGastosComNotas({ variaveis, cicloLabel }: { variaveis: GastoVariavel[]; cicloLabel: string }) {
  const comNota = variaveis.filter((v) => v.tem_nota);
  const totalNotas = comNota.reduce((a, v) => a + v.valor, 0);

  const exportarPDF = () => {
    if (comNota.length === 0) { toast.error("Nenhum gasto com nota para exportar."); return; }
    const doc = new jsPDF();
    const w = doc.internal.pageSize.getWidth();

    doc.setFontSize(18);
    doc.setFont("helvetica", "bold");
    doc.text("Relatório de Gastos com Nota Fiscal", w / 2, 20, { align: "center" });
    doc.setFontSize(10);
    doc.setFont("helvetica", "normal");
    doc.text(`Ciclo: ${cicloLabel}`, w / 2, 28, { align: "center" });
    doc.text(`Gerado em: ${format(getDataBrasilia(), "dd/MM/yyyy 'às' HH:mm", { locale: ptBR })}`, w / 2, 34, { align: "center" });

    doc.setDrawColor(200);
    doc.line(14, 38, w - 14, 38);

    let y = 46;
    doc.setFontSize(9);
    doc.setFont("helvetica", "bold");
    doc.text("Descrição", 14, y);
    doc.text("CNPJ", 90, y);
    doc.text("Valor", w - 14, y, { align: "right" });
    y += 2;
    doc.line(14, y, w - 14, y);
    y += 6;

    doc.setFont("helvetica", "normal");
    comNota.forEach((v) => {
      if (y > 270) { doc.addPage(); y = 20; }
      doc.text(v.descricao.substring(0, 40), 14, y);
      doc.text(v.cnpj_nota ?? "—", 90, y);
      doc.text(fmt(v.valor), w - 14, y, { align: "right" });
      if (v.info_adicional) {
        y += 5;
        doc.setFontSize(7);
        doc.setTextColor(120);
        doc.text(`↳ ${v.info_adicional.substring(0, 80)}`, 16, y);
        doc.setFontSize(9);
        doc.setTextColor(0);
      }
      y += 7;
    });

    y += 4;
    doc.line(14, y, w - 14, y);
    y += 8;
    doc.setFont("helvetica", "bold");
    doc.setFontSize(12);
    doc.text("Total com Nota Fiscal:", 14, y);
    doc.text(fmt(totalNotas), w - 14, y, { align: "right" });

    doc.save(`Gastos_com_Nota_${cicloLabel.replace(/\s/g, "_")}.pdf`);
    toast.success("PDF exportado com sucesso!");
  };

  return (
    <div className="space-y-6">
      {/* Métricas */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <CardOS className="p-5 justify-center">
          <p className="text-[10px] text-muted-foreground uppercase tracking-widest font-bold mb-1">Total com Nota</p>
          <p className="text-3xl font-extrabold text-foreground">{fmt(totalNotas)}</p>
        </CardOS>
        <CardOS className="p-5 justify-center">
          <p className="text-[10px] text-muted-foreground uppercase tracking-widest font-bold mb-1">Registros com Nota</p>
          <p className="text-3xl font-extrabold text-foreground">{comNota.length}</p>
        </CardOS>
      </div>

      {/* Lista + Export */}
      <div className="bg-card border border-border rounded-[2rem] overflow-hidden flex flex-col">
        <div className="p-5 border-b border-border flex justify-between items-center bg-muted/30">
          <div>
            <h3 className="text-foreground font-extrabold tracking-tight">Gastos com Nota Fiscal</h3>
            <p className="text-[10px] text-muted-foreground uppercase tracking-widest font-bold mt-1">({comNota.length} registros)</p>
          </div>
          <ButtonOS size="sm" variant="outline" className="gap-1.5 rounded-xl h-8 px-3" onClick={exportarPDF} disabled={comNota.length === 0}>
            <Download className="h-3 w-3" /> Exportar PDF
          </ButtonOS>
        </div>
        <div className="p-4 space-y-3 overflow-y-auto flex-1">
          {comNota.length === 0 ? (
            <div className="text-center py-10 space-y-3">
              <FileText className="h-10 w-10 text-muted-foreground/50 mx-auto" />
              <p className="text-sm text-muted-foreground font-medium">Nenhum gasto com nota fiscal neste ciclo.</p>
              <p className="text-xs text-muted-foreground/70">Marque "Essa compra teve nota fiscal?" ao registrar um gasto do dia a dia.</p>
            </div>
          ) : comNota.map((v) => (
            <div key={v.id} className="flex items-center justify-between gap-4 rounded-2xl border border-border bg-muted/30 p-4 hover:border-primary/20 transition-colors">
              <div className="flex-1 min-w-0">
                <span className="font-bold text-foreground truncate block mb-1">{v.descricao}</span>
                <div className="flex flex-wrap items-center gap-2">
                  {v.data_referencia && <span className="text-[10px] uppercase tracking-widest font-bold text-muted-foreground bg-muted px-2 py-0.5 rounded-md">{format(new Date(v.data_referencia), "dd/MM")}</span>}
                  {v.cnpj_nota && (
                    <span className="text-[10px] uppercase tracking-widest font-bold text-primary/70 bg-primary/10 px-2 py-0.5 rounded-md flex items-center gap-1">
                      <Info className="h-3 w-3" /> {v.cnpj_nota}
                    </span>
                  )}
                  {v.info_adicional && <span className="text-xs font-medium text-muted-foreground truncate">{v.info_adicional}</span>}
                </div>
              </div>
              <span className="font-extrabold text-foreground shrink-0">{fmt(v.valor)}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// ─── Aba Imposto ──────────────────────────────────────────────────────────────

function AbaImposto({ config, faturamentoCiclo, onSave }: { config: ConfigFinanceira | null; faturamentoCiclo: number; onSave: () => void }) {
  const { usuario } = useAuth();
  const { estabelecimentoAtivoId } = useUnidades();
  const estabId = estabelecimentoAtivoId ?? usuario?.estabelecimento_id;
  const [tipoSelecionado, setTipoSelecionado] = useState<"fixo" | "percentual" | null>(null);
  const [valorDas, setValorDas] = useState(0);
  const [percentual, setPercentual] = useState("");
  const [saving, setSaving] = useState(false);
  const [editando, setEditando] = useState(false);

  useEffect(() => {
    if (config?.tipo_imposto === "fixo") { setTipoSelecionado("fixo"); setValorDas(config.valor_das ?? 0); }
    else if (config?.tipo_imposto === "percentual") { setTipoSelecionado("percentual"); setPercentual(String(config.percentual_imposto ?? "")); }
  }, [config]);

  const handleSalvar = async () => {
    if (!tipoSelecionado) { toast.error("Selecione um tipo de imposto."); return; }
    if (tipoSelecionado === "fixo") {
      if (valorDas <= 0) { toast.error("Informe um valor válido para o DAS."); return; }
    } else {
      const v = parseFloat(percentual.replace(",", "."));
      if (isNaN(v) || v <= 0 || v > 100) { toast.error("Informe um percentual válido (0-100)."); return; }
    }
    setSaving(true);
    try {
      const updates: any = {
        tipo_imposto: tipoSelecionado,
        percentual_imposto: tipoSelecionado === "percentual" ? parseFloat(percentual.replace(",", ".")) : 0,
        valor_das: tipoSelecionado === "fixo" ? valorDas : 0,
      };
      if (config?.id) {
        const { error } = await supabase.from("configuracoes_financeiras").update(updates).eq("id", config.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from("configuracoes_financeiras").insert({ ...updates, estabelecimento_id: estabId!, dia_fechamento: 1 } as any);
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
          <div className="w-16 h-16 bg-primary/10 border border-primary/20 rounded-3xl mx-auto flex items-center justify-center">
            <Receipt className="h-8 w-8 text-primary" />
          </div>
          <div>
            <h2 className="text-2xl font-extrabold text-foreground tracking-tight">Regime de Imposto</h2>
            <p className="text-sm text-muted-foreground mt-2 font-medium">Configure como o imposto é calculado no seu estabelecimento para abater ao lucro líquido.</p>
          </div>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[
            { tipo: "fixo" as const, Icon: DollarSign, title: "Guia DAS Fixo", desc: "Simples Nacional — valor fixo pago todos os meses independente das vendas." },
            { tipo: "percentual" as const, Icon: Percent, title: "Porcentagem", desc: "Calculado dinamicamente sobre o faturamento bruto de cada ciclo." },
          ].map(({ tipo, Icon, title, desc }) => (
            <button key={tipo} onClick={() => { setTipoSelecionado(tipo); setEditando(true); }}
              className="rounded-[2rem] border border-border bg-card hover:border-primary/50 hover:bg-primary/5 transition-all p-6 text-left space-y-4 group">
              <div className="w-12 h-12 rounded-2xl bg-muted flex items-center justify-center group-hover:bg-primary/20 transition-colors">
                <Icon className="h-6 w-6 text-muted-foreground group-hover:text-primary" />
              </div>
              <div>
                <p className="text-lg font-bold text-foreground mb-1">{title}</p>
                <p className="text-xs font-medium text-muted-foreground leading-relaxed">{desc}</p>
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
          <ButtonOS variant="ghost" size="icon" className="h-10 w-10 shrink-0 bg-muted" onClick={() => { setEditando(false); setTipoSelecionado(config?.tipo_imposto as any ?? null); }}>
            <ArrowLeft className="h-5 w-5" />
          </ButtonOS>
          <h2 className="text-lg font-bold text-foreground tracking-tight">{tipoSelecionado === "fixo" ? "Configurar DAS Fixo" : "Configurar Porcentagem"}</h2>
        </div>
        {tipoSelecionado === "fixo" ? (
          <div className="space-y-4">
            <div className="rounded-2xl border border-border bg-muted/50 p-4 text-sm font-medium text-muted-foreground leading-relaxed">Informe o valor mensal exato que paga na Guia DAS.</div>
            <div><LabelOS>Valor mensal (R$) *</LabelOS><CurrencyInput value={valorDas} onChange={setValorDas} className="text-xl" /></div>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="rounded-2xl border border-border bg-muted/50 p-4 text-sm font-medium text-muted-foreground leading-relaxed">Informe o percentual de imposto que declara sobre o faturamento para calcularmos automaticamente.</div>
            <div>
              <LabelOS>Percentual sobre Faturamento (%) *</LabelOS>
              <div className="relative">
                <InputOS value={percentual} onChange={(e: any) => setPercentual(e.target.value)} placeholder="Ex: 8" inputMode="decimal" className="pr-12 text-xl" />
                <span className="absolute right-4 top-1/2 -translate-y-1/2 text-sm font-bold text-muted-foreground">%</span>
              </div>
            </div>
          </div>
        )}
        <div className="flex gap-3 pt-4 border-t border-border">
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
          <div className="w-12 h-12 bg-primary/10 border border-primary/20 rounded-full flex items-center justify-center">
            {config.tipo_imposto === "fixo" ? <DollarSign className="h-5 w-5 text-primary" /> : <Percent className="h-5 w-5 text-primary" />}
          </div>
          <div>
            <div className="flex items-center gap-2">
              <p className="text-base font-extrabold text-foreground tracking-tight">{config.tipo_imposto === "fixo" ? "Guia Mensal Fixa" : "Taxa Variável (%)"}</p>
              <CheckCircle2 className="h-4 w-4 text-success" />
            </div>
            <p className="text-sm font-medium text-muted-foreground mt-0.5">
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
          <div className="flex items-center gap-2 mb-6"><Receipt className="h-5 w-5 text-muted-foreground" /><h3 className="text-base font-extrabold text-foreground tracking-tight">Projeção deste Ciclo</h3></div>
          {config.tipo_imposto === "percentual" ? (
            <div className="space-y-4">
              <div className="flex justify-between items-center text-sm border-b border-border pb-3"><span className="font-bold text-muted-foreground uppercase tracking-widest text-[10px]">Faturação Base</span><span className="font-bold text-foreground">{fmt(faturamentoCiclo)}</span></div>
              <div className="flex justify-between items-center text-sm border-b border-border pb-3"><span className="font-bold text-muted-foreground uppercase tracking-widest text-[10px]">Taxa Aplicada</span><span className="font-bold text-foreground">{config.percentual_imposto}%</span></div>
              <div className="flex justify-between items-center pt-2"><span className="font-extrabold text-foreground tracking-tight">Previsão a Pagar</span><span className="text-xl font-extrabold text-red-500">{fmt(impostoCalculado)}</span></div>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex justify-between items-center text-sm border-b border-border pb-3"><span className="font-bold text-muted-foreground uppercase tracking-widest text-[10px]">Taxa Fixa DAS</span><span className="font-extrabold text-foreground">{fmt(config.valor_das)}</span></div>
              <div className="flex justify-between items-center pt-2"><span className="font-extrabold text-foreground tracking-tight">Previsão a Pagar</span><span className="text-xl font-extrabold text-red-500">{fmt(impostoCalculado)}</span></div>
            </div>
          )}
        </CardOS>
        <CardOS variant="dashed" className="p-6 justify-center">
          <AlertTriangle className="h-8 w-8 text-warning/80 mb-4" />
          <h4 className="text-sm font-bold text-foreground mb-2">Processamento</h4>
          <p className="text-xs font-medium text-muted-foreground leading-relaxed">As alterações feitas ao regime fiscal são marcadas para o futuro e aplicadas no <strong className="text-foreground">próximo fecho de ciclo</strong>, garantindo a integridade dos dados históricos do sistema.</p>
        </CardOS>
      </div>
    </div>
  );
}

// ─── Locked Tab Screen ────────────────────────────────────────────────────────

function LockedTabScreen({ title, desc, onUpgrade }: { title: string; desc: string; onUpgrade: () => void }) {
  return (
    <div className="space-y-6 pt-4 max-w-xl mx-auto text-center">
      <div className="w-16 h-16 bg-warning/10 border border-warning/20 rounded-3xl mx-auto flex items-center justify-center">
        <Lock className="h-8 w-8 text-warning" />
      </div>
      <div>
        <h2 className="text-2xl font-extrabold text-foreground tracking-tight">{title}</h2>
        <p className="text-sm text-muted-foreground mt-3 font-medium leading-relaxed max-w-md mx-auto">{desc}</p>
      </div>
      <ButtonOS onClick={onUpgrade} className="gap-2 mx-auto">Ver Planos Disponíveis</ButtonOS>
    </div>
  );
}

// ─── Aba Histórico ────────────────────────────────────────────────────────────

function AbaHistorico({ estabId }: { estabId: string }) {
  type CicloHist = { id: string; data_inicio: string; data_fim: string; total_fixos: number; total_variaveis: number; total_geral: number; fechado_em: string; expanded: boolean; loadingDetail: boolean; itens_fixos?: any[]; itens_variaveis?: any[] };
  const [ciclos, setCiclos] = useState<CicloHist[]>([]);
  const [loadingH, setLoadingH] = useState(true);

  useEffect(() => {
    (async () => {
      setLoadingH(true);
      const { data, error } = await supabase.from("historico_ciclos").select("id, data_inicio, data_fim, total_fixos, total_variaveis, total_geral, fechado_em").eq("estabelecimento_id", estabId).order("data_fim", { ascending: false });
      if (!error) setCiclos(((data as any[]) ?? []).map(c => ({ ...c, total_fixos: Number(c.total_fixos), total_variaveis: Number(c.total_variaveis), total_geral: Number(c.total_geral), expanded: false, loadingDetail: false })));
      setLoadingH(false);
    })();
  }, [estabId]);

  const toggleCiclo = async (cicloId: string) => {
    const idx = ciclos.findIndex(c => c.id === cicloId);
    if (idx === -1) return;
    const ciclo = ciclos[idx];
    if (ciclo.itens_fixos !== undefined) { setCiclos(prev => prev.map((c, i) => i === idx ? { ...c, expanded: !c.expanded } : c)); return; }
    setCiclos(prev => prev.map((c, i) => i === idx ? { ...c, expanded: true, loadingDetail: true } : c));
    const [rF, rV] = await Promise.all([
      supabase.from("historico_itens_fixos").select("id, descricao, valor, observacao").eq("ciclo_id", cicloId).order("created_at"),
      supabase.from("historico_itens_variaveis").select("id, descricao, valor, observacao, data_lancamento").eq("ciclo_id", cicloId).order("data_lancamento"),
    ]);
    setCiclos(prev => prev.map((c, i) => i === idx ? { ...c, loadingDetail: false, itens_fixos: (rF.data as any[] ?? []).map(f => ({ ...f, valor: Number(f.valor) })), itens_variaveis: (rV.data as any[] ?? []).map(v => ({ ...v, valor: Number(v.valor) })) } : c));
  };

  if (loadingH) return <div className="flex items-center justify-center py-20"><RefreshCw className="h-8 w-8 animate-spin text-primary" /></div>;

  if (ciclos.length === 0) return (
    <div className="text-center py-12 space-y-3">
      <History className="h-10 w-10 text-muted-foreground/50 mx-auto" />
      <p className="text-sm text-muted-foreground font-medium">Nenhum ciclo fechado ainda.</p>
      <p className="text-xs text-muted-foreground/70">Feche o ciclo mensal na aba de Despesas para começar o histórico.</p>
    </div>
  );

  const totalAcumulado = ciclos.reduce((a, c) => a + c.total_geral, 0);

  return (
    <div className="space-y-4">
      <CardOS className="p-5 flex-row items-center justify-between">
        <div>
          <p className="text-[10px] text-muted-foreground uppercase tracking-widest font-bold mb-1">Total acumulado em gastos</p>
          <p className="text-2xl font-extrabold text-red-500">{fmt(totalAcumulado)}</p>
        </div>
        <TrendingDown className="h-8 w-8 text-muted-foreground/30" />
      </CardOS>

      {ciclos.map(ciclo => {
        const inicioLabel = format(new Date(ciclo.data_inicio + "T12:00:00"), "dd/MM/yyyy", { locale: ptBR });
        const fimLabel = format(new Date(ciclo.data_fim + "T12:00:00"), "dd/MM/yyyy", { locale: ptBR });
        const fechadoLabel = format(new Date(ciclo.fechado_em), "dd/MM/yyyy 'às' HH:mm", { locale: ptBR });
        return (
          <div key={ciclo.id} className="rounded-[2rem] border border-border bg-card overflow-hidden">
            <button className="w-full flex items-center gap-4 p-5 hover:bg-accent/50 transition-colors text-left" onClick={() => toggleCiclo(ciclo.id)}>
              <History className="h-4 w-4 text-muted-foreground shrink-0" />
              <div className="flex-1 min-w-0">
                <p className="text-sm font-bold text-foreground">{inicioLabel} a {fimLabel}</p>
                <p className="text-[10px] text-muted-foreground uppercase tracking-widest font-bold">Fechado em {fechadoLabel}</p>
              </div>
              <div className="text-right shrink-0">
                <p className="text-sm font-extrabold text-foreground">{fmt(ciclo.total_geral)}</p>
                <p className="text-[10px] text-muted-foreground uppercase tracking-widest font-bold">total</p>
              </div>
              {ciclo.expanded ? <ChevronDown className="h-4 w-4 text-muted-foreground shrink-0" /> : <ChevronRight className="h-4 w-4 text-muted-foreground shrink-0" />}
            </button>
            {ciclo.expanded && (
              <div className="border-t border-border p-5 space-y-4">
                {ciclo.loadingDetail ? (
                  <div className="flex justify-center py-4"><RefreshCw className="h-5 w-5 animate-spin text-primary" /></div>
                ) : (
                  <>
                    <div className="grid grid-cols-3 gap-3">
                      {[{ label: "Fixos", value: ciclo.total_fixos }, { label: "Variáveis", value: ciclo.total_variaveis }, { label: "Total", value: ciclo.total_geral, danger: true }].map(m => (
                        <div key={m.label} className="rounded-2xl bg-muted/50 border border-border p-3 text-center">
                          <p className="text-[10px] text-muted-foreground uppercase tracking-widest font-bold">{m.label}</p>
                          <p className={`text-sm font-extrabold ${m.danger ? "text-red-500" : "text-foreground"}`}>{fmt(m.value)}</p>
                        </div>
                      ))}
                    </div>
                    {(ciclo.itens_fixos?.length ?? 0) > 0 && (
                      <div className="space-y-2">
                        <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">Gastos Mensais ({ciclo.itens_fixos!.length})</p>
                        {ciclo.itens_fixos!.map((item: any) => (
                          <div key={item.id} className="flex items-start justify-between gap-3 text-sm">
                            <div className="flex-1 min-w-0"><p className="font-bold text-foreground truncate">{item.descricao}</p>{item.observacao && <p className="text-xs text-muted-foreground truncate">{item.observacao}</p>}</div>
                            <span className="font-extrabold text-foreground shrink-0">{fmt(item.valor)}</span>
                          </div>
                        ))}
                      </div>
                    )}
                    {(ciclo.itens_variaveis?.length ?? 0) > 0 && (
                      <div className="space-y-2">
                        <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">Gastos do Dia a Dia ({ciclo.itens_variaveis!.length})</p>
                        {ciclo.itens_variaveis!.map((item: any) => (
                          <div key={item.id} className="flex items-start justify-between gap-3 text-sm">
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-2"><p className="font-bold text-foreground truncate">{item.descricao}</p>{item.data_lancamento && <span className="text-[10px] text-muted-foreground shrink-0">{format(new Date(item.data_lancamento + "T12:00:00"), "dd/MM", { locale: ptBR })}</span>}</div>
                              {item.observacao && <p className="text-xs text-muted-foreground truncate">{item.observacao}</p>}
                            </div>
                            <span className="font-extrabold text-foreground shrink-0">{fmt(item.valor)}</span>
                          </div>
                        ))}
                      </div>
                    )}
                    {(ciclo.itens_fixos?.length ?? 0) === 0 && (ciclo.itens_variaveis?.length ?? 0) === 0 && (
                      <p className="text-sm text-muted-foreground text-center py-2">Nenhum item registrado neste ciclo.</p>
                    )}
                  </>
                )}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

// ─── Main Component ───────────────────────────────────────────────────────────

export default function GastosFinanceiros() {
  const { usuario, loading } = useAuth();
  const { temAcesso } = usePlano();
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState("gastos");
  const queryClient = useQueryClient();

  const [modalFixoOpen, setModalFixoOpen] = useState(false);
  const [editandoFixo, setEditandoFixo] = useState<GastoFixo | null>(null);
  const [modalVariavelOpen, setModalVariavelOpen] = useState(false);
  const [editandoVariavel, setEditandoVariavel] = useState<GastoVariavel | null>(null);
  const [deletandoVariavel, setDeletandoVariavel] = useState<GastoVariavel | null>(null);
  const [fechandoCiclo, setFechandoCiclo] = useState(false);
  const [confirmFechamento, setConfirmFechamento] = useState(false);

  const { estabelecimentoAtivoId } = useUnidades();
  const estabId = estabelecimentoAtivoId ?? usuario?.estabelecimento_id;

  const { data: fetchedData, isLoading } = useQuery({
    queryKey: ["gastos-financeiros", estabId],
    enabled: !!usuario && !!estabId,
    queryFn: async () => {
      const [rConfig, rFixos, rVariaveis] = await Promise.all([
        supabase.from("configuracoes_financeiras").select("id, dia_fechamento, tipo_imposto, percentual_imposto, valor_das").eq("estabelecimento_id", estabId!).maybeSingle(),
        supabase.from("gastos_fixos").select("id, descricao, valor, observacao, ativo").eq("estabelecimento_id", estabId!).order("created_at", { ascending: true }),
        supabase.from("gastos_variaveis").select("id, descricao, valor, observacao, data_referencia, created_at, tem_nota, cnpj_nota, info_adicional").eq("estabelecimento_id", estabId!).order("created_at", { ascending: false }),
      ]);

      if (rConfig.error) throw rConfig.error;
      if (rFixos.error) throw rFixos.error;
      if (rVariaveis.error) throw rVariaveis.error;

      let cfgData = rConfig.data as any;
      if (!cfgData) {
        const { data: newCfg, error: insertErr } = await supabase.from("configuracoes_financeiras").insert({ estabelecimento_id: estabId!, dia_fechamento: 1 } as any).select("id, dia_fechamento, tipo_imposto, percentual_imposto, valor_das").single();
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

      const fixosList = ((rFixos.data as any[]) ?? []).map((f) => ({ id: f.id, descricao: f.descricao, valor: Number(f.valor), observacao: f.observacao ?? null, ativo: f.ativo ?? true }));
      const variaveisList = ((rVariaveis.data as any[]) ?? []).map((v) => ({ id: v.id, descricao: v.descricao, valor: Number(v.valor), observacao: v.observacao ?? null, data_referencia: v.data_referencia, created_at: v.created_at, tem_nota: v.tem_nota ?? false, cnpj_nota: v.cnpj_nota ?? null, info_adicional: v.info_adicional ?? null }));

      const cicloAtual = getCicloAtual(cfg.dia_fechamento);
      const { data: rFat } = await supabase.rpc("get_relatorio_resumo", {
        p_data_inicio: format(cicloAtual.inicio, "yyyy-MM-dd"),
        p_data_fim: format(cicloAtual.fim, "yyyy-MM-dd"),
      });

      return { config: cfg, fixos: fixosList, variaveis: variaveisList, faturamentoCiclo: Number((rFat as any[])?.[0]?.total_faturado ?? 0) };
    },
  });

  const config = fetchedData?.config ?? null;
  const fixos = fetchedData?.fixos ?? [];
  const variaveis = fetchedData?.variaveis ?? [];
  const faturamentoCiclo = fetchedData?.faturamentoCiclo ?? 0;

  const ciclo = config ? getCicloAtual(config.dia_fechamento) : null;
  const totalFixos = fixos.filter((f) => f.ativo).reduce((a, f) => a + f.valor, 0);
  const totalVariaveis = variaveis.reduce((a, v) => a + v.valor, 0);
  const totalGeral = totalFixos + totalVariaveis;

  const fetchData = useCallback(() => {
    queryClient.invalidateQueries({ queryKey: ["gastos-financeiros", estabId] });
    queryClient.invalidateQueries({ queryKey: ["dashboard-financeiro"] });
  }, [estabId, queryClient]);

  const toggleFixoAtivo = async (fixo: GastoFixo) => {
    const { error } = await supabase.from("gastos_fixos").update({ ativo: !fixo.ativo } as any).eq("id", fixo.id);
    if (error) { toast.error(error.message); return; }
    toast.success(fixo.ativo ? "Gasto inativado." : "Gasto reativado.");
    fetchData();
  };

  const deletarVariavel = async () => {
    if (!deletandoVariavel) return;
    const { error } = await supabase.from("gastos_variaveis").delete().eq("id", deletandoVariavel.id);
    if (error) { toast.error(error.message); return; }
    toast.success("Gasto excluído.");
    setDeletandoVariavel(null);
    fetchData();
  };

  const fecharCiclo = async () => {
    if (!ciclo || !usuario || !config) return;
    setFechandoCiclo(true);
    try {
      const { data, error } = await (supabase as any).rpc("fechar_ciclo_mensal", {
        p_estabelecimento_id: estabId,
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

  if (!usuario) return <Navigate to="/login" replace />;
  if (usuario.tipo !== "admin") return <Navigate to="/" replace />;

  const dataReferenciaHoje = format(getDataBrasilia(), "yyyy-MM-dd");

  return (
    <div className="min-h-full bg-background text-foreground font-sans selection:bg-primary/30 selection:text-primary pb-20">

      {/* Header */}
      <header className="border-b border-border bg-background/80 backdrop-blur-md sticky top-0 z-10 px-6 py-4 flex items-center gap-4">
        <Link to="/">
          <ButtonOS variant="outline" size="icon" className="h-10 w-10 shrink-0 rounded-xl"><ArrowLeft className="h-5 w-5" /></ButtonOS>
        </Link>
        <div className="flex-1 min-w-0">
          <h1 className="text-xl font-bold text-foreground tracking-tight flex items-center gap-2">
            Gestão Financeira
            {isLoading && <RefreshCw className="h-4 w-4 animate-spin text-primary" />}
          </h1>
          {ciclo && <p className="text-[10px] font-bold text-primary uppercase tracking-widest mt-0.5">Ciclo: {ciclo.label}</p>}
        </div>
      </header>

      <main className="max-w-5xl mx-auto p-6 space-y-6">

        <>
        {/* Tabs */}
        <div className="flex gap-2 border-b border-border pb-6 overflow-x-auto">
          {[
            { id: "gastos", label: "Despesas & Custos", Icon: TrendingDown },
            { id: "notas", label: "Gastos com Notas", Icon: FileText },
            { id: "imposto", label: "Regime Fiscal", Icon: Receipt },
            { id: "historico", label: "Histórico", Icon: History },
          ].map(({ id, label, Icon }) => (
            <button key={id} onClick={() => setActiveTab(id)}
              className={`px-5 py-3 rounded-full text-sm font-bold transition-all whitespace-nowrap flex items-center gap-2 ${activeTab === id ? "bg-primary text-primary-foreground" : "bg-card text-muted-foreground hover:text-foreground hover:bg-accent border border-border"}`}>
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
              <CardOS className="p-5 justify-center"><p className="text-[10px] text-muted-foreground uppercase tracking-widest font-bold mb-1">Total Mensais</p><p className="text-3xl font-extrabold text-foreground">{fmt(totalFixos)}</p></CardOS>
              <CardOS className="p-5 justify-center"><p className="text-[10px] text-muted-foreground uppercase tracking-widest font-bold mb-1">Total Dia a Dia</p><p className="text-3xl font-extrabold text-foreground">{fmt(totalVariaveis)}</p></CardOS>
              <CardOS variant="danger" className="p-5 justify-center"><p className="text-[10px] text-red-400/80 uppercase tracking-widest font-bold mb-1">Total Geral de Saídas</p><p className="text-3xl font-extrabold text-red-500">{fmt(totalGeral)}</p></CardOS>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Gastos Fixos */}
              <div className="bg-card border border-border rounded-[2rem] overflow-hidden flex flex-col">
                <div className="p-5 border-b border-border flex justify-between items-center bg-muted/30">
                  <div>
                    <h3 className="text-foreground font-extrabold tracking-tight">Gastos Mensais</h3>
                    <p className="text-[10px] text-muted-foreground uppercase tracking-widest font-bold mt-1">({fixos.filter(f => f.ativo).length} ativos)</p>
                  </div>
                  <ButtonOS size="sm" variant="outline" className="gap-1 rounded-xl h-8 px-3" onClick={() => { setEditandoFixo(null); setModalFixoOpen(true); }}>
                    <Plus className="h-3 w-3" /> Registar
                  </ButtonOS>
                </div>
                <div className="p-4 space-y-3 overflow-y-auto flex-1">
                  {fixos.length === 0 ? (
                    <p className="text-sm text-muted-foreground font-medium text-center py-6">Nenhum gasto mensal criado.</p>
                  ) : fixos.map(f => (
                    <div key={f.id} className={`flex items-center justify-between gap-4 rounded-2xl border border-border bg-muted/30 p-4 transition-colors ${!f.ativo ? "opacity-40" : "hover:border-primary/20"}`}>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1">
                          <span className="font-bold text-foreground truncate">{f.descricao}</span>
                          {!f.ativo && <BadgeOS variant="default" className="text-[8px] px-1.5 py-0">Desativado</BadgeOS>}
                        </div>
                        {f.observacao && <p className="text-xs font-medium text-muted-foreground truncate">{f.observacao}</p>}
                      </div>
                      <div className="flex flex-col items-end gap-2 shrink-0">
                        <span className="font-extrabold text-foreground">{fmt(f.valor)}</span>
                        <div className="flex items-center gap-2">
                          <button onClick={() => { setEditandoFixo(f); setModalFixoOpen(true); }} className="text-muted-foreground hover:text-foreground transition-colors"><Pencil className="h-4 w-4" /></button>
                          <div className="w-px h-3 bg-border mx-1" />
                          <SwitchOS checked={f.ativo} onCheckedChange={() => toggleFixoAtivo(f)} />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Gastos Variáveis */}
              <div className="bg-card border border-border rounded-[2rem] overflow-hidden flex flex-col">
                <div className="p-5 border-b border-border flex justify-between items-center bg-muted/30">
                  <div>
                    <h3 className="text-foreground font-extrabold tracking-tight">Gastos do Dia a Dia</h3>
                    <p className="text-[10px] text-muted-foreground uppercase tracking-widest font-bold mt-1">({variaveis.length} neste ciclo)</p>
                  </div>
                  <ButtonOS size="sm" variant="outline" className="gap-1 rounded-xl h-8 px-3" onClick={() => { setEditandoVariavel(null); setModalVariavelOpen(true); }}>
                    <Plus className="h-3 w-3" /> Registar
                  </ButtonOS>
                </div>
                <div className="p-4 space-y-3 overflow-y-auto flex-1">
                  {variaveis.length === 0 ? (
                    <p className="text-sm text-muted-foreground font-medium text-center py-6">Nenhum gasto extra neste ciclo.</p>
                  ) : variaveis.map(v => (
                    <div key={v.id} className="flex items-center justify-between gap-4 rounded-2xl border border-border bg-muted/30 p-4 hover:border-primary/20 transition-colors">
                      <div className="flex-1 min-w-0">
                        <span className="font-bold text-foreground truncate block mb-1">{v.descricao}</span>
                        <div className="flex flex-wrap items-center gap-2">
                          {v.data_referencia && <span className="text-[10px] uppercase tracking-widest font-bold text-muted-foreground bg-muted px-2 py-0.5 rounded-md">{format(new Date(v.data_referencia), "dd/MM")}</span>}
                          {v.tem_nota && <span className="text-[10px] uppercase tracking-widest font-bold text-primary/70 bg-primary/10 px-2 py-0.5 rounded-md flex items-center gap-1"><FileText className="h-3 w-3" /> NF</span>}
                          {v.observacao && <span className="text-xs font-medium text-muted-foreground truncate">{v.observacao}</span>}
                        </div>
                      </div>
                      <div className="flex flex-col items-end gap-2 shrink-0">
                        <span className="font-extrabold text-foreground">{fmt(v.valor)}</span>
                        <div className="flex items-center gap-3">
                          <button onClick={() => { setEditandoVariavel(v); setModalVariavelOpen(true); }} className="text-muted-foreground hover:text-foreground transition-colors"><Pencil className="h-4 w-4" /></button>
                          <button onClick={() => setDeletandoVariavel(v)} className="text-red-500/70 hover:text-red-400 transition-colors"><Trash2 className="h-4 w-4" /></button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Fechar Ciclo */}
            <CardOS variant="dashed" className="flex-col sm:flex-row items-center gap-6">
              <div className="w-12 h-12 rounded-full border border-warning/20 bg-warning/10 flex items-center justify-center shrink-0">
                <CalendarDays className="h-5 w-5 text-warning" />
              </div>
              <div className="flex-1 text-center sm:text-left">
                <h4 className="text-sm font-extrabold text-foreground mb-1 tracking-tight">Encerrar Período Contabilístico</h4>
                <p className="text-xs font-medium text-muted-foreground leading-relaxed max-w-2xl">
                  Irá guardar o histórico exato do estado financeiro atual. Os <strong>gastos do dia a dia deste mês serão limpos</strong> para iniciar um novo ciclo, mas os gastos mensais manter-se-ão ativos.
                </p>
              </div>
              <ButtonOS variant="outline" className="shrink-0 w-full sm:w-auto mt-4 sm:mt-0" onClick={() => setConfirmFechamento(true)} disabled={fechandoCiclo}>
                {fechandoCiclo ? "A Processar..." : "Fechar Ciclo Atual"}
              </ButtonOS>
            </CardOS>
          </div>
        )}

        {/* ── Aba Gastos com Notas ── */}
        {activeTab === "notas" && (
            <AbaGastosComNotas variaveis={variaveis} cicloLabel={ciclo?.label ?? ""} />
        )}

        {/* ── Aba Imposto ── */}
        {activeTab === "imposto" && (
            <AbaImposto config={config} faturamentoCiclo={faturamentoCiclo} onSave={fetchData} />
        )}

        {/* ── Aba Histórico ── */}
        {activeTab === "historico" && (
            <AbaHistorico estabId={estabId!} />
        )}
        </>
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
        <p className="text-sm font-medium text-muted-foreground leading-relaxed">
          Tem a certeza que deseja eliminar o gasto <strong className="text-foreground">{deletandoVariavel?.descricao}</strong> no valor de <strong className="text-foreground">{fmt(deletandoVariavel?.valor ?? 0)}</strong>? Esta ação não pode ser desfeita.
        </p>
      </ModalOS>

      <ModalOS open={confirmFechamento} onClose={() => setConfirmFechamento(false)} title="Confirmar Fecho de Ciclo" headerIcon={AlertTriangle}
        footer={
          <>
            <ButtonOS variant="ghost" onClick={() => setConfirmFechamento(false)}>Cancelar</ButtonOS>
            <ButtonOS onClick={fecharCiclo} disabled={fechandoCiclo} className="sm:w-auto w-full gap-2">
              <Save className="h-4 w-4" /> {fechandoCiclo ? "A Processar..." : "Encerrar Ciclo"}
            </ButtonOS>
          </>
        }
      >
        <div className="space-y-4">
          <p className="text-sm font-medium text-muted-foreground leading-relaxed">
            Vai criar um registo final para este ciclo com <strong>{fixos.filter(f => f.ativo).length} despesas fixas</strong> e <strong>{variaveis.length} despesas variáveis</strong> (Total: <span className="text-red-500 font-bold">{fmt(totalGeral)}</span>).
          </p>
          <div className="p-4 bg-warning/10 border border-warning/20 rounded-xl flex items-start gap-3">
            <AlertTriangle className="h-5 w-5 text-warning shrink-0" />
            <p className="text-xs font-medium text-muted-foreground leading-relaxed">
              <strong className="text-foreground">Atenção:</strong> As despesas variáveis serão limpas. Os gastos mensais permanecerão configurados para o próximo ciclo.
            </p>
          </div>
        </div>
      </ModalOS>
    </div>
  );
}
