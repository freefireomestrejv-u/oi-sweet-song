import { useState, useEffect, useCallback } from "react";
import { Navigate, Link } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import { useUnidades } from "@/hooks/useUnidades";
import { supabase } from "@/integrations/supabase/client";
import { formatBRL } from "@/utils/format";
import { format, startOfMonth, endOfMonth, subDays } from "date-fns";
import { getDataBrasilia } from "@/utils/dataBrasilia";
import { getCicloAtual } from "@/utils/cicloFinanceiro";
import { ptBR } from "date-fns/locale";
import {
  ArrowLeft, TrendingUp, TrendingDown, Minus, RefreshCw,
  DollarSign, CreditCard, ShoppingBag, Receipt, Landmark, Building2, Shuffle, Tag, FileDown, ClipboardList,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import jsPDF from "jspdf";

interface DRELine {
  label: string;
  value: number;
  pct: number;
  type: "revenue" | "expense" | "subtotal" | "result";
  icon?: React.ReactNode;
}

type Periodo = "ciclo" | "30dias" | string;

// ── Design System (themed) ──────────────────────────────────────────────────
import { CardOS, ButtonOS } from "@/utils/themeDesignSystem";

// ── Main ───────────────────────────────────────────────────────────────────
export default function DRE() {
  const { usuario, loading } = useAuth();
  const { estabelecimentoAtivoId } = useUnidades();
  const navigate = useNavigate();
  const [periodo, setPeriodo] = useState<Periodo>("ciclo");
  const [lines, setLines] = useState<DRELine[]>([]);
  const [loadingData, setLoadingData] = useState(true);
  const [meses, setMeses] = useState<string[]>([]);

  const [periodoRange, setPeriodoRange] = useState<{ inicio: Date; fim: Date } | null>(null);
  const [gastosFixosList, setGastosFixosList] = useState<{ descricao: string; valor: number }[]>([]);
  const [gastosVarList, setGastosVarList] = useState<{ descricao: string; valor: number }[]>([]);
  const [custosOpList, setCustosOpList] = useState<{ categoria: string; valor: number }[]>([]);
  const [nomeEstabelecimento, setNomeEstabelecimento] = useState("");

  useEffect(() => {
    const ms: string[] = [];
    const now = getDataBrasilia();
    for (let i = 0; i < 12; i++) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      ms.push(format(d, "yyyy-MM"));
    }
    setMeses(ms);
  }, []);

  const fetchDRE = useCallback(async () => {
    if (!usuario) return;
    setLoadingData(true);
    try {
      const estabId = estabelecimentoAtivoId ?? usuario.estabelecimento_id;
      const hoje = getDataBrasilia();

      const { data: cfg } = await supabase
        .from("configuracoes_financeiras")
        .select("taxa_credito_percentual, taxa_debito_percentual, tipo_imposto, percentual_imposto, valor_das, dia_fechamento")
        .eq("estabelecimento_id", estabId)
        .limit(1)
        .maybeSingle();

      const config = cfg as any ?? {};
      const dia = config.dia_fechamento ?? 1;

      let inicio: Date, fim: Date;
      if (periodo === "ciclo") {
        const ciclo = getCicloAtual(dia);
        inicio = ciclo.inicio;
        fim = ciclo.fim;
      } else if (periodo === "30dias") {
        fim = hoje;
        inicio = subDays(hoje, 30);
      } else {
        const [y, m] = periodo.split("-").map(Number);
        inicio = new Date(y, m - 1, 1);
        fim = endOfMonth(inicio);
      }

      const inicioISO = inicio.toISOString();
      const fimISO = fim.toISOString();
      const inicioDate = format(inicio, "yyyy-MM-dd");
      const fimDate = format(fim, "yyyy-MM-dd");

      const [pagRes, comandasRes, fixosRes, varRes, produtosAllRes, estabRes, adicionaisConfigRes, categoriasOpRes] = await Promise.all([
        supabase.from("pagamentos").select("valor, metodo").eq("estabelecimento_id", estabId).gte("criado_em", inicioISO).lte("criado_em", fimISO),
        supabase.from("comandas").select("id, valor_total, desconto_manual, adicionais, comanda_itens(quantidade, preco_unitario, produto_id)").eq("estabelecimento_id", estabId).eq("status", "fechada").gte("closed_at", inicioISO).lte("closed_at", fimISO),
        supabase.from("gastos_fixos").select("descricao, valor").eq("estabelecimento_id", estabId).eq("ativo", true),
        supabase.from("gastos_variaveis").select("descricao, valor").eq("estabelecimento_id", estabId).gte("data_referencia", inicioDate).lte("data_referencia", fimDate),
        supabase.from("produtos").select("id, preco_venda, preco_custo").eq("estabelecimento_id", estabId),
        supabase.from("estabelecimentos").select("nome").eq("id", estabId).single(),
        (supabase as any).from("configuracoes_adicionais_comanda").select("id, nome, tem_custo, custo_unitario, categoria_custo_id, tipo").eq("estabelecimento_id", estabId).eq("tem_custo", true),
        (supabase as any).from("categorias_custo_operacional").select("id, nome").eq("estabelecimento_id", estabId),
      ]);

      setPeriodoRange({ inicio, fim });
      setNomeEstabelecimento(estabRes.data?.nome ?? "Estabelecimento");
      setGastosFixosList((fixosRes.data ?? []).map((g: any) => ({ descricao: g.descricao, valor: Number(g.valor) })));
      setGastosVarList((varRes.data ?? []).map((g: any) => ({ descricao: g.descricao, valor: Number(g.valor) })));

      const pags = pagRes.data ?? [];
      const comandas = comandasRes.data ?? [];
      const produtosAll = produtosAllRes.data ?? [];

      const faturamento = pags.reduce((s, p: any) => s + Number(p.valor), 0);

      const precoVendaMap = new Map((produtosAll as any[]).map((p: any) => [p.id, Number(p.preco_venda)]));
      let totalDescontosPromo = 0;
      let faturamentoBruto = 0;
      (comandas as any[]).forEach(c => {
        (c.comanda_itens ?? []).forEach((i: any) => {
          const originalPrice = precoVendaMap.get(i.produto_id) ?? Number(i.preco_unitario);
          const chargedPrice = Number(i.preco_unitario);
          const qty = Number(i.quantidade);
          faturamentoBruto += originalPrice * qty;
          if (originalPrice > chargedPrice) {
            totalDescontosPromo += (originalPrice - chargedPrice) * qty;
          }
        });
      });

      let totalDescontosManuais = 0;
      (comandas as any[]).forEach(c => {
        totalDescontosManuais += Number(c.desconto_manual ?? 0);
      });

      const totalCredito = pags.filter((p: any) => p.metodo === "credito").reduce((s, p: any) => s + Number(p.valor), 0);
      const totalDebito = pags.filter((p: any) => p.metodo === "debito").reduce((s, p: any) => s + Number(p.valor), 0);
      const taxaCredito = totalCredito * (Number(config.taxa_credito_percentual ?? 0) / 100);
      const taxaDebito = totalDebito * (Number(config.taxa_debito_percentual ?? 0) / 100);
      const totalTaxas = taxaCredito + taxaDebito;

      const faturamentoLiquido = faturamento - totalTaxas;

      const produtoIds = new Set<string>();
      (comandas as any[]).forEach(c => {
        (c.comanda_itens ?? []).forEach((i: any) => produtoIds.add(i.produto_id));
      });
      let cpv = 0;
      const custoMap = new Map((produtosAll as any[]).map((p: any) => [p.id, Number(p.preco_custo)]));
      (comandas as any[]).forEach(c => {
        (c.comanda_itens ?? []).forEach((i: any) => {
          cpv += (custoMap.get(i.produto_id) ?? 0) * Number(i.quantidade);
        });
      });

      const lucroBruto = faturamentoLiquido - cpv;

      let imposto = 0;
      if (config.tipo_imposto === "percentual") imposto = faturamento * (Number(config.percentual_imposto ?? 0) / 100);
      else if (config.tipo_imposto === "fixo") imposto = Number(config.valor_das ?? 0);

      const gastosFixos = (fixosRes.data ?? []).reduce((s, g: any) => s + Number(g.valor), 0);
      const gastosVar = (varRes.data ?? []).reduce((s, g: any) => s + Number(g.valor), 0);

      const adicionaisConfigItems = (adicionaisConfigRes.data ?? []) as any[];
      const categoriasOp = (categoriasOpRes.data ?? []) as any[];
      const configMap = new Map(adicionaisConfigItems.map((a: any) => [a.id, a]));
      const categoriaNomeMap = new Map(categoriasOp.map((c: any) => [c.id, c.nome]));
      const custoPorCategoria: Record<string, number> = {};

      (comandas as any[]).forEach(c => {
        const adicionais = c.adicionais as Record<string, unknown> | null;
        if (!adicionais) return;
        for (const [configId, valor] of Object.entries(adicionais)) {
          const cfg2 = configMap.get(configId);
          if (!cfg2 || !cfg2.tem_custo || cfg2.custo_unitario <= 0) continue;
          let qtd = 0;
          if (cfg2.tipo === "boolean" && valor === true) qtd = 1;
          else if (typeof valor === "number") qtd = valor;
          else continue;
          if (qtd <= 0) continue;
          const custo = qtd * Number(cfg2.custo_unitario);
          const catNome = cfg2.categoria_custo_id ? (categoriaNomeMap.get(cfg2.categoria_custo_id) ?? "Sem categoria") : "Sem categoria";
          custoPorCategoria[catNome] = (custoPorCategoria[catNome] ?? 0) + custo;
        }
      });

      const totalCustosOp = Object.values(custoPorCategoria).reduce((s, v) => s + v, 0);
      const custosOpEntries = Object.entries(custoPorCategoria).map(([categoria, valor]) => ({ categoria, valor })).sort((a, b) => b.valor - a.valor);
      setCustosOpList(custosOpEntries);

      const lucroLiquido = lucroBruto - imposto - gastosFixos - gastosVar - totalDescontosManuais - totalCustosOp;

      const pct = (v: number) => faturamento > 0 ? (v / faturamento) * 100 : 0;
      const dreLines: DRELine[] = [
        { label: "Faturamento Bruto", value: faturamentoBruto > 0 ? faturamentoBruto : faturamento, pct: faturamentoBruto > 0 ? (faturamentoBruto / (faturamento || 1)) * 100 : 100, type: "revenue", icon: <DollarSign className="h-5 w-5" /> },
      ];
      if (totalDescontosPromo > 0.01) {
        dreLines.push({ label: "Desc. Promoção Automática", value: totalDescontosPromo, pct: pct(totalDescontosPromo), type: "expense", icon: <Tag className="h-4 w-4" /> });
      }
      if (totalDescontosManuais > 0.01) {
        dreLines.push({ label: "Desc. Manual (fechamento)", value: totalDescontosManuais, pct: pct(totalDescontosManuais), type: "expense", icon: <Tag className="h-4 w-4" /> });
      }
      dreLines.push(
        { label: "Faturamento Recebido", value: faturamento, pct: 100, type: "subtotal", icon: <Receipt className="h-4 w-4" /> },
        { label: "Taxas de Cartão", value: totalTaxas, pct: pct(totalTaxas), type: "expense", icon: <CreditCard className="h-4 w-4" /> },
        { label: "Faturamento Líquido", value: faturamentoLiquido, pct: pct(faturamentoLiquido), type: "subtotal", icon: <Receipt className="h-4 w-4" /> },
        { label: "Custo dos Produtos", value: cpv, pct: pct(cpv), type: "expense", icon: <ShoppingBag className="h-4 w-4" /> },
        { label: "Lucro Bruto", value: lucroBruto, pct: pct(lucroBruto), type: "subtotal", icon: <TrendingUp className="h-4 w-4" /> },
        { label: "Impostos", value: imposto, pct: pct(imposto), type: "expense", icon: <Landmark className="h-4 w-4" /> },
        { label: "Gastos Mensais", value: gastosFixos, pct: pct(gastosFixos), type: "expense", icon: <Building2 className="h-4 w-4" /> },
        { label: "Gastos do Dia a Dia", value: gastosVar, pct: pct(gastosVar), type: "expense", icon: <Shuffle className="h-4 w-4" /> },
      );
      if (totalCustosOp > 0.01) {
        dreLines.push({ label: "Custos Operacionais da Comanda", value: totalCustosOp, pct: pct(totalCustosOp), type: "expense", icon: <ClipboardList className="h-4 w-4" /> });
      }
      dreLines.push(
        { label: "Lucro Líquido", value: lucroLiquido, pct: pct(lucroLiquido), type: "result", icon: lucroLiquido >= 0 ? <TrendingUp className="h-5 w-5" /> : <TrendingDown className="h-5 w-5" /> },
      );
      setLines(dreLines);
    } catch {
      // silent
    } finally {
      setLoadingData(false);
    }
  }, [usuario, estabelecimentoAtivoId, periodo]);

  useEffect(() => { fetchDRE(); }, [fetchDRE]);

  if (!usuario) return <Navigate to="/login" replace />;

  const faturamento = lines.find(l => l.type === "revenue")?.value ?? 0;
  const lucroLiquido = lines.find(l => l.type === "result")?.value ?? 0;
  const lucroPositivo = lucroLiquido >= 0;
  const expenses = lines.filter(l => l.type === "expense");

  const periodoLabel = periodo === "ciclo"
    ? "Ciclo Atual"
    : periodo === "30dias"
    ? "Últimos 30 dias"
    : format(new Date(periodo + "-01"), "MMMM yyyy", { locale: ptBR });

  const exportPDF = () => {
    const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
    const pw = doc.internal.pageSize.getWidth();
    const margin = 16;
    let y = 20;

    const fmtBRL = (v: number) => Number(v).toLocaleString("pt-BR", { style: "currency", currency: "BRL", minimumFractionDigits: 2 });
    const fmtDate = (d: Date) => format(d, "dd/MM/yyyy", { locale: ptBR });

    doc.setFontSize(18);
    doc.setFont("helvetica", "bold");
    doc.text(nomeEstabelecimento, margin, y);
    y += 8;
    doc.setFontSize(13);
    doc.setTextColor(80);
    doc.text("Demonstrativo de Resultado — DRE", margin, y);
    y += 7;
    doc.setFontSize(10);
    if (periodoRange) {
      doc.text(`Período: ${fmtDate(periodoRange.inicio)} a ${fmtDate(periodoRange.fim)}`, margin, y);
      y += 5;
    }
    doc.text(`Gerado em ${format(getDataBrasilia(), "dd/MM/yyyy 'às' HH:mm", { locale: ptBR })}`, margin, y);
    y += 10;
    doc.setDrawColor(200); doc.line(margin, y, pw - margin, y); y += 8;

    doc.setTextColor(0);
    for (const line of lines) {
      const isResult = line.type === "result";
      const isSubtotal = line.type === "subtotal";
      const isExpense = line.type === "expense";

      if (isResult) { y += 4; doc.setDrawColor(200); doc.line(margin, y - 2, pw - margin, y - 2); }

      doc.setFontSize(isResult ? 12 : isSubtotal ? 11 : 10);
      doc.setFont("helvetica", isResult || isSubtotal ? "bold" : "normal");

      if (isResult && line.value < 0) doc.setTextColor(200, 50, 50);
      else if (isResult) doc.setTextColor(60, 140, 30);
      else doc.setTextColor(40);

      const prefix = isExpense ? "(-) " : isSubtotal ? "(=) " : "";
      doc.text(`${prefix}${line.label}`, margin, y);

      const valStr = `${isExpense ? "- " : ""}${fmtBRL(Math.abs(line.value))}`;
      doc.text(valStr, pw - margin, y, { align: "right" });

      const pctStr = `${line.pct.toFixed(1)}%`;
      doc.setFontSize(8); doc.setTextColor(140);
      doc.text(pctStr, pw - margin - doc.getTextWidth(valStr) - 4, y, { align: "right" });

      y += isResult ? 8 : 6;

      if (line.label === "Gastos Mensais" && gastosFixosList.length > 0) {
        doc.setFontSize(8); doc.setFont("helvetica", "normal"); doc.setTextColor(120);
        for (const g of gastosFixosList) {
          doc.text(`   • ${g.descricao}`, margin + 4, y);
          doc.text(fmtBRL(g.valor), pw - margin, y, { align: "right" });
          y += 4.5;
          if (y > 270) { doc.addPage(); y = 20; }
        }
        y += 2;
      }
      if (line.label === "Gastos do Dia a Dia" && gastosVarList.length > 0) {
        doc.setFontSize(8); doc.setFont("helvetica", "normal"); doc.setTextColor(120);
        for (const g of gastosVarList) {
          doc.text(`   • ${g.descricao}`, margin + 4, y);
          doc.text(fmtBRL(g.valor), pw - margin, y, { align: "right" });
          y += 4.5;
          if (y > 270) { doc.addPage(); y = 20; }
        }
        y += 2;
      }
      if (line.label === "Custos Operacionais da Comanda" && custosOpList.length > 0) {
        doc.setFontSize(8); doc.setFont("helvetica", "normal"); doc.setTextColor(120);
        for (const g of custosOpList) {
          doc.text(`   • ${g.categoria}`, margin + 4, y);
          doc.text(fmtBRL(g.valor), pw - margin, y, { align: "right" });
          y += 4.5;
          if (y > 270) { doc.addPage(); y = 20; }
        }
        y += 2;
      }
      if (y > 270) { doc.addPage(); y = 20; }
    }

    y = doc.internal.pageSize.getHeight() - 14;
    doc.setFontSize(8); doc.setTextColor(160); doc.setFont("helvetica", "italic");
    doc.text("Vaibly — Relatório gerado automaticamente pelo sistema", pw / 2, y, { align: "center" });

    const slug = nomeEstabelecimento.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/-+$/, "");
    const mesAno = periodoRange ? format(periodoRange.inicio, "MM-yyyy") : format(getDataBrasilia(), "MM-yyyy");
    doc.save(`DRE_${slug}_${mesAno}.pdf`);
  };

  return (
    <div className="min-h-full bg-background text-foreground font-sans selection:bg-primary/30 selection:text-primary pb-20 relative">

      {/* Header */}
      <header className="border-b border-border bg-background/80 backdrop-blur-md sticky top-0 z-10 px-6 py-4 flex items-center gap-4">
        <Link to="/">
          <ButtonOS variant="outline" size="icon" className="h-10 w-10 shrink-0 rounded-xl">
            <ArrowLeft className="h-5 w-5" />
          </ButtonOS>
        </Link>
        <div className="flex-1 min-w-0">
          <h1 className="text-xl font-bold text-foreground tracking-tight">DRE</h1>
          <p className="text-xs font-medium text-muted-foreground uppercase tracking-widest mt-0.5">
            Demonstrativo de Resultado · {periodoLabel}
          </p>
        </div>
        <ButtonOS variant="ghost" size="icon" onClick={exportPDF} disabled={loadingData || lines.length === 0} className="rounded-xl" title="Exportar PDF">
          <FileDown className="h-5 w-5" />
        </ButtonOS>
        <ButtonOS variant="ghost" size="icon" onClick={fetchDRE} disabled={loadingData} className="rounded-xl">
          <RefreshCw className={`h-5 w-5 ${loadingData ? "animate-spin" : ""}`} />
        </ButtonOS>
      </header>

      <main className="max-w-5xl mx-auto p-6 space-y-6">

        {/* Period Filter */}
        <div className="flex gap-2 overflow-x-auto pb-2 scrollbar-none" data-tour="periodo-dre">
          {[
            { label: "Ciclo Atual", value: "ciclo" },
            { label: "Últimos 30 dias", value: "30dias" },
          ].map((opt) => (
            <button
              key={opt.value}
              onClick={() => setPeriodo(opt.value)}
              className={`px-5 py-2.5 rounded-full text-xs font-bold transition-all whitespace-nowrap uppercase tracking-widest ${
                periodo === opt.value
                  ? "bg-primary text-primary-foreground"
                  : "bg-muted text-muted-foreground hover:text-foreground hover:bg-accent border border-border"
              }`}
            >
              {opt.label}
            </button>
          ))}
          <select
            value={meses.includes(periodo) ? periodo : ""}
            onChange={e => { if (e.target.value) setPeriodo(e.target.value); }}
            className={`px-5 py-2.5 rounded-full text-xs font-bold transition-all whitespace-nowrap uppercase tracking-widest appearance-none cursor-pointer ${
              meses.includes(periodo)
                ? "bg-primary text-primary-foreground"
                : "bg-muted text-muted-foreground hover:text-foreground hover:bg-accent border border-border"
            }`}
          >
            <option value="" disabled>Mês específico</option>
            {meses.map(m => (
              <option key={m} value={m}>
                {format(new Date(m + "-01"), "MMMM yyyy", { locale: ptBR })}
              </option>
            ))}
          </select>
        </div>

        {loadingData ? (
          <div className="flex items-center justify-center py-32">
            <RefreshCw className="h-8 w-8 animate-spin text-primary" />
          </div>
        ) : (
          <>
            {/* Hero Cards: Faturamento + Lucro Líquido */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <CardOS variant="orange" className="min-h-[180px] justify-between" data-tour="receita">
                <div className="flex items-center gap-2 mb-2">
                  <DollarSign className="h-5 w-5 opacity-60" />
                  <span className="text-xs font-bold uppercase tracking-widest opacity-60">Faturamento Total</span>
                </div>
                <span className="text-4xl font-black tracking-tight whitespace-nowrap">
                  {formatBRL(faturamento)}
                </span>
                <span className="text-xs font-bold opacity-50 mt-1">100% da receita</span>
              </CardOS>

              <CardOS className="min-h-[180px] justify-between">
                <div className="flex items-center gap-2 mb-2">
                  {lucroPositivo
                    ? <TrendingUp className="h-5 w-5 text-primary" />
                    : <TrendingDown className="h-5 w-5 text-red-400" />
                  }
                  <span className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Lucro Líquido</span>
                </div>
                <span className={`text-4xl font-black tracking-tight whitespace-nowrap ${
                  lucroPositivo ? "text-primary" : "text-red-400"
                }`}>
                  {formatBRL(lucroLiquido)}
                </span>
                <div className="flex items-center gap-2 mt-1">
                  <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${
                    lucroPositivo
                      ? "bg-primary/20 text-primary"
                      : "bg-red-500/20 text-red-400"
                  }`}>
                    {faturamento > 0 ? ((lucroLiquido / faturamento) * 100).toFixed(1) : "0.0"}%
                  </span>
                  <span className="text-xs text-muted-foreground font-medium">do faturamento</span>
                </div>
              </CardOS>
            </div>

            {/* Expense Breakdown */}
            <CardOS className="gap-1">
              <div className="flex items-center gap-2 mb-4">
                <Minus className="h-4 w-4 text-muted-foreground" />
                <span className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Deduções e Despesas</span>
              </div>

              <div className="space-y-1">
              {expenses.map((line, i) => (
                  <div key={i} className="flex flex-col sm:flex-row sm:items-center sm:justify-between py-3 px-4 rounded-2xl hover:bg-accent transition-colors group gap-1 sm:gap-0">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="h-9 w-9 rounded-xl bg-muted flex items-center justify-center text-muted-foreground group-hover:text-foreground transition-colors shrink-0">
                        {line.icon}
                      </div>
                      <span className="text-sm font-semibold text-muted-foreground">{line.label}</span>
                    </div>
                    <div className="flex items-center gap-3 pl-12 sm:pl-0 shrink-0">
                      <span className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground bg-muted px-2.5 py-1 rounded-full">
                        {line.pct.toFixed(1)}%
                      </span>
                      <span className="text-sm font-bold text-red-400 tabular-nums whitespace-nowrap">
                        - {formatBRL(Math.abs(line.value))}
                      </span>
                    </div>
                  </div>
                ))}

                {/* Breakdown por categoria de custos operacionais */}
                {custosOpList.length > 0 && (
                  <div className="ml-12 mt-1 mb-2 space-y-1">
                    {custosOpList.map((item, i) => (
                      <div key={i} className="flex items-center justify-between py-1.5 px-3 rounded-lg bg-accent/50">
                        <span className="text-xs text-muted-foreground">• {item.categoria}</span>
                        <span className="text-xs font-medium text-muted-foreground tabular-nums">- {formatBRL(item.valor)}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </CardOS>

            {/* Subtotals Bento Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {lines.filter(l => l.type === "subtotal").map((line, i) => (
                <CardOS key={i} variant="outline" className="min-h-[120px] justify-between">
                  <div className="flex items-center gap-2 mb-2">
                    <div className="h-7 w-7 rounded-lg bg-muted flex items-center justify-center text-muted-foreground">
                      {line.icon}
                    </div>
                    <span className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">{line.label}</span>
                  </div>
                  <span className="text-2xl font-black tracking-tight text-foreground whitespace-nowrap">
                    {formatBRL(line.value)}
                  </span>
                  <span className="text-[10px] font-bold text-muted-foreground mt-1">
                    {line.pct.toFixed(1)}% do faturamento
                  </span>
                </CardOS>
              ))}
            </div>

            {/* Promoções e Descontos section */}
            {(() => {
              const promoLine = lines.find(l => l.label === "Descontos Promocionais");
              if (!promoLine || promoLine.value < 0.01) return null;
              const lucro = lines.find(l => l.type === "result")?.value ?? 0;
              const fat = lines.find(l => l.type === "revenue")?.value ?? 1;
              const pctFaturamento = fat > 0 ? (promoLine.value / fat) * 100 : 0;
              return (
                <CardOS variant="outline" className="gap-3 border-primary/20">
                  <div className="flex items-center gap-2 mb-1">
                    <Tag className="h-4 w-4 text-primary" />
                    <span className="text-xs font-bold uppercase tracking-widest text-primary">Promoções e Descontos</span>
                  </div>
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-sm text-muted-foreground">Total descontado no período</span>
                      <span className="text-sm font-bold text-red-400">- {formatBRL(promoLine.value)}</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-sm text-muted-foreground">Redução no lucro líquido</span>
                      <span className="text-sm font-bold text-red-400">- {formatBRL(promoLine.value)}</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-sm text-muted-foreground">% do faturamento cedido</span>
                      <span className="text-sm font-bold text-foreground">{pctFaturamento.toFixed(1)}%</span>
                    </div>
                  </div>
                </CardOS>
              );
            })()}

            {/* Waterfall visual bar */}
            <CardOS className="gap-4">
              <span className="text-xs font-bold uppercase tracking-widest text-muted-foreground mb-2">Composição do Resultado</span>
              {lines.map((line, i) => {
                const maxVal = Math.max(...lines.map(l => Math.abs(l.value)), 1);
                const barWidth = (Math.abs(line.value) / maxVal) * 100;
                const isResult = line.type === "result";
                const isRevenue = line.type === "revenue";
                const isSubtotal = line.type === "subtotal";

                let barColor = "bg-red-500/40";
                if (isRevenue) barColor = "bg-primary/60";
                else if (isSubtotal) barColor = "bg-muted-foreground/20";
                else if (isResult) barColor = line.value >= 0 ? "bg-primary/60" : "bg-red-500/60";

                return (
                  <div key={i} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className={`font-semibold ${isResult ? "text-foreground" : "text-muted-foreground"}`}>
                        {line.type === "expense" ? "(-) " : line.type === "subtotal" ? "(=) " : ""}{line.label}
                      </span>
                      <span className={`font-bold tabular-nums ${
                        isResult
                          ? line.value >= 0 ? "text-primary" : "text-red-400"
                          : isRevenue ? "text-primary" : "text-foreground"
                      }`}>
                        {formatBRL(line.value)}
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-muted overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-700 ${barColor}`}
                        style={{ width: `${barWidth}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </CardOS>
          </>
        )}
      </main>
    </div>
  );
}
