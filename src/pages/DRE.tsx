import { useState, useEffect, useCallback } from "react";
import { Navigate, Link } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import { useUnidades } from "@/hooks/useUnidades";
import { supabase } from "@/integrations/supabase/client";
import { formatBRL } from "@/utils/format";
import { format, startOfMonth, endOfMonth, subDays } from "date-fns";
import { ptBR } from "date-fns/locale";
import {
  ArrowLeft, TrendingUp, TrendingDown, Minus, RefreshCw,
  DollarSign, CreditCard, ShoppingBag, Receipt, Landmark, Building2, Shuffle,
} from "lucide-react";
import { useNavigate } from "react-router-dom";

interface DRELine {
  label: string;
  value: number;
  pct: number;
  type: "revenue" | "expense" | "subtotal" | "result";
  icon?: React.ReactNode;
}

type Periodo = "ciclo" | "30dias" | string;

// ── Design System ──────────────────────────────────────────────────────────
const CardOS = ({ children, className = "", variant = "dark" }: { children: React.ReactNode; className?: string; variant?: "dark" | "green" | "outline" }) => {
  const variants = {
    dark: "bg-[#141414] border border-white/5 text-white",
    green: "bg-[#a3e635] text-zinc-950",
    outline: "bg-transparent border border-white/10 text-white",
  };
  return (
    <div className={`rounded-[2rem] p-6 flex flex-col relative overflow-hidden w-full min-w-0 ${variants[variant]} ${className}`}>
      {children}
    </div>
  );
};

const ButtonOS = ({ children, variant = "default", size = "default", className = "", ...props }: any) => {
  const base = "inline-flex items-center justify-center font-bold transition-colors focus-visible:outline-none disabled:opacity-50 disabled:pointer-events-none rounded-full";
  const sizes: Record<string, string> = { default: "h-11 px-6 py-2", sm: "h-9 px-5 text-xs", icon: "h-10 w-10" };
  const variants: Record<string, string> = {
    default: "bg-[#a3e635] text-zinc-950 hover:bg-[#92cf2f]",
    outline: "border border-white/10 bg-transparent text-white hover:bg-white/5",
    ghost: "text-zinc-400 hover:text-white hover:bg-white/5",
  };
  return (
    <button className={`${base} ${sizes[size]} ${variants[variant] ?? variants.default} ${className}`} {...props}>
      {children}
    </button>
  );
};

// ── Main ───────────────────────────────────────────────────────────────────
export default function DRE() {
  const { usuario, loading } = useAuth();
  const { estabelecimentoAtivoId } = useUnidades();
  const navigate = useNavigate();
  const [periodo, setPeriodo] = useState<Periodo>("ciclo");
  const [lines, setLines] = useState<DRELine[]>([]);
  const [loadingData, setLoadingData] = useState(true);
  const [meses, setMeses] = useState<string[]>([]);

  useEffect(() => {
    const ms: string[] = [];
    const now = new Date();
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
      const hoje = new Date();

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
        if (dia === 1) {
          inicio = startOfMonth(hoje);
          fim = endOfMonth(hoje);
        } else {
          const fechamento = new Date(hoje.getFullYear(), hoje.getMonth(), dia);
          if (hoje < fechamento) {
            inicio = new Date(hoje.getFullYear(), hoje.getMonth() - 1, dia);
            fim = new Date(fechamento.getTime() - 1);
          } else {
            inicio = fechamento;
            const prox = new Date(hoje.getFullYear(), hoje.getMonth() + 1, dia);
            fim = new Date(prox.getTime() - 1);
          }
        }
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

      const [pagRes, comandasRes, fixosRes, varRes] = await Promise.all([
        supabase.from("pagamentos").select("valor, metodo").eq("estabelecimento_id", estabId).gte("criado_em", inicioISO).lte("criado_em", fimISO),
        supabase.from("comandas").select("id, valor_total, comanda_itens(quantidade, preco_unitario, produto_id)").eq("estabelecimento_id", estabId).eq("status", "fechada").gte("closed_at", inicioISO).lte("closed_at", fimISO),
        supabase.from("gastos_fixos").select("valor").eq("estabelecimento_id", estabId).eq("ativo", true),
        supabase.from("gastos_variaveis").select("valor").eq("estabelecimento_id", estabId).gte("data_referencia", inicioDate).lte("data_referencia", fimDate),
      ]);

      const pags = pagRes.data ?? [];
      const comandas = comandasRes.data ?? [];

      const faturamento = pags.reduce((s, p: any) => s + Number(p.valor), 0);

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
      if (produtoIds.size > 0) {
        const { data: produtos } = await supabase.from("produtos").select("id, preco_custo").in("id", Array.from(produtoIds));
        const custoMap = new Map((produtos ?? []).map((p: any) => [p.id, Number(p.preco_custo)]));
        (comandas as any[]).forEach(c => {
          (c.comanda_itens ?? []).forEach((i: any) => {
            cpv += (custoMap.get(i.produto_id) ?? 0) * Number(i.quantidade);
          });
        });
      }

      const lucroBruto = faturamentoLiquido - cpv;

      let imposto = 0;
      if (config.tipo_imposto === "percentual") imposto = faturamento * (Number(config.percentual_imposto ?? 0) / 100);
      else if (config.tipo_imposto === "fixo") imposto = Number(config.valor_das ?? 0);

      const gastosFixos = (fixosRes.data ?? []).reduce((s, g: any) => s + Number(g.valor), 0);
      const gastosVar = (varRes.data ?? []).reduce((s, g: any) => s + Number(g.valor), 0);

      const lucroLiquido = lucroBruto - imposto - gastosFixos - gastosVar;

      const pct = (v: number) => faturamento > 0 ? (v / faturamento) * 100 : 0;
      setLines([
        { label: "Faturamento Total", value: faturamento, pct: 100, type: "revenue", icon: <DollarSign className="h-5 w-5" /> },
        { label: "Taxas de Cartão", value: totalTaxas, pct: pct(totalTaxas), type: "expense", icon: <CreditCard className="h-4 w-4" /> },
        { label: "Faturamento Líquido", value: faturamentoLiquido, pct: pct(faturamentoLiquido), type: "subtotal", icon: <Receipt className="h-4 w-4" /> },
        { label: "Custo dos Produtos", value: cpv, pct: pct(cpv), type: "expense", icon: <ShoppingBag className="h-4 w-4" /> },
        { label: "Lucro Bruto", value: lucroBruto, pct: pct(lucroBruto), type: "subtotal", icon: <TrendingUp className="h-4 w-4" /> },
        { label: "Impostos", value: imposto, pct: pct(imposto), type: "expense", icon: <Landmark className="h-4 w-4" /> },
        { label: "Gastos Fixos", value: gastosFixos, pct: pct(gastosFixos), type: "expense", icon: <Building2 className="h-4 w-4" /> },
        { label: "Gastos Variáveis", value: gastosVar, pct: pct(gastosVar), type: "expense", icon: <Shuffle className="h-4 w-4" /> },
        { label: "Lucro Líquido", value: lucroLiquido, pct: pct(lucroLiquido), type: "result", icon: lucroLiquido >= 0 ? <TrendingUp className="h-5 w-5" /> : <TrendingDown className="h-5 w-5" /> },
      ]);
    } catch {
      // silent
    } finally {
      setLoadingData(false);
    }
  }, [usuario, estabelecimentoAtivoId, periodo]);

  useEffect(() => { fetchDRE(); }, [fetchDRE]);

  if (loading) return (
    <div className="min-h-screen bg-[#0a0a0a] flex items-center justify-center">
      <RefreshCw className="h-8 w-8 animate-spin text-[#a3e635]" />
    </div>
  );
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
          <h1 className="text-xl font-bold text-white tracking-tight">DRE</h1>
          <p className="text-xs font-medium text-zinc-500 uppercase tracking-widest mt-0.5">
            Demonstrativo de Resultado · {periodoLabel}
          </p>
        </div>
        <ButtonOS variant="ghost" size="icon" onClick={fetchDRE} disabled={loadingData} className="rounded-xl bg-white/5">
          <RefreshCw className={`h-5 w-5 ${loadingData ? "animate-spin" : ""}`} />
        </ButtonOS>
      </header>

      <main className="max-w-5xl mx-auto p-6 space-y-6">

        {/* Period Filter */}
        <div className="flex gap-2 overflow-x-auto pb-2 scrollbar-none">
          {[
            { label: "Ciclo Atual", value: "ciclo" },
            { label: "Últimos 30 dias", value: "30dias" },
          ].map((opt) => (
            <button
              key={opt.value}
              onClick={() => setPeriodo(opt.value)}
              className={`px-5 py-2.5 rounded-full text-xs font-bold transition-all whitespace-nowrap uppercase tracking-widest ${
                periodo === opt.value
                  ? "bg-[#a3e635] text-zinc-950"
                  : "bg-[#141414] text-zinc-400 hover:text-white hover:bg-white/5 border border-white/5"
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
                ? "bg-[#a3e635] text-zinc-950"
                : "bg-[#141414] text-zinc-400 hover:text-white hover:bg-white/5 border border-white/5"
            }`}
            style={{ colorScheme: "dark" }}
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
            <RefreshCw className="h-8 w-8 animate-spin text-[#a3e635]" />
          </div>
        ) : (
          <>
            {/* Hero Cards: Faturamento + Lucro Líquido */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <CardOS variant="green" className="min-h-[180px] justify-between">
                <div className="flex items-center gap-2 mb-2">
                  <DollarSign className="h-5 w-5 opacity-60" />
                  <span className="text-xs font-bold uppercase tracking-widest opacity-60">Faturamento Total</span>
                </div>
                <span className="text-4xl font-black tracking-tight whitespace-nowrap">
                  {formatBRL(faturamento)}
                </span>
                <span className="text-xs font-bold opacity-50 mt-1">100% da receita</span>
              </CardOS>

              <CardOS variant={lucroPositivo ? "dark" : "dark"} className="min-h-[180px] justify-between">
                <div className="flex items-center gap-2 mb-2">
                  {lucroPositivo
                    ? <TrendingUp className="h-5 w-5 text-[#a3e635]" />
                    : <TrendingDown className="h-5 w-5 text-red-400" />
                  }
                  <span className="text-xs font-bold uppercase tracking-widest text-zinc-500">Lucro Líquido</span>
                </div>
                <span className={`text-4xl font-black tracking-tight whitespace-nowrap ${
                  lucroPositivo ? "text-[#a3e635]" : "text-red-400"
                }`}>
                  {formatBRL(lucroLiquido)}
                </span>
                <div className="flex items-center gap-2 mt-1">
                  <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${
                    lucroPositivo
                      ? "bg-[#a3e635]/20 text-[#a3e635]"
                      : "bg-red-500/20 text-red-400"
                  }`}>
                    {faturamento > 0 ? ((lucroLiquido / faturamento) * 100).toFixed(1) : "0.0"}%
                  </span>
                  <span className="text-xs text-zinc-500 font-medium">do faturamento</span>
                </div>
              </CardOS>
            </div>

            {/* Expense Breakdown */}
            <CardOS className="gap-1">
              <div className="flex items-center gap-2 mb-4">
                <Minus className="h-4 w-4 text-zinc-500" />
                <span className="text-xs font-bold uppercase tracking-widest text-zinc-500">Deduções e Despesas</span>
              </div>

              <div className="space-y-1">
              {expenses.map((line, i) => (
                  <div key={i} className="flex flex-col sm:flex-row sm:items-center sm:justify-between py-3 px-4 rounded-2xl hover:bg-white/[0.03] transition-colors group gap-1 sm:gap-0">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="h-9 w-9 rounded-xl bg-white/5 flex items-center justify-center text-zinc-400 group-hover:text-zinc-200 transition-colors shrink-0">
                        {line.icon}
                      </div>
                      <span className="text-sm font-semibold text-zinc-300">{line.label}</span>
                    </div>
                    <div className="flex items-center gap-3 pl-12 sm:pl-0 shrink-0">
                      <span className="text-[10px] font-bold uppercase tracking-widest text-zinc-500 bg-white/5 px-2.5 py-1 rounded-full">
                        {line.pct.toFixed(1)}%
                      </span>
                      <span className="text-sm font-bold text-red-400 tabular-nums whitespace-nowrap">
                        - {formatBRL(Math.abs(line.value))}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </CardOS>

            {/* Subtotals Bento Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {lines.filter(l => l.type === "subtotal").map((line, i) => (
                <CardOS key={i} variant="outline" className="min-h-[120px] justify-between">
                  <div className="flex items-center gap-2 mb-2">
                    <div className="h-7 w-7 rounded-lg bg-white/5 flex items-center justify-center text-zinc-400">
                      {line.icon}
                    </div>
                    <span className="text-[10px] font-bold uppercase tracking-widest text-zinc-500">{line.label}</span>
                  </div>
                  <span className="text-2xl font-black tracking-tight text-white whitespace-nowrap">
                    {formatBRL(line.value)}
                  </span>
                  <span className="text-[10px] font-bold text-zinc-500 mt-1">
                    {line.pct.toFixed(1)}% do faturamento
                  </span>
                </CardOS>
              ))}
            </div>

            {/* Waterfall visual bar */}
            <CardOS className="gap-4">
              <span className="text-xs font-bold uppercase tracking-widest text-zinc-500 mb-2">Composição do Resultado</span>
              {lines.map((line, i) => {
                const maxVal = Math.max(...lines.map(l => Math.abs(l.value)), 1);
                const barWidth = (Math.abs(line.value) / maxVal) * 100;
                const isResult = line.type === "result";
                const isRevenue = line.type === "revenue";
                const isSubtotal = line.type === "subtotal";

                let barColor = "bg-red-500/40";
                if (isRevenue) barColor = "bg-[#a3e635]/60";
                else if (isSubtotal) barColor = "bg-white/10";
                else if (isResult) barColor = line.value >= 0 ? "bg-[#a3e635]/60" : "bg-red-500/60";

                return (
                  <div key={i} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className={`font-semibold ${isResult ? "text-white" : "text-zinc-400"}`}>
                        {line.type === "expense" ? "(-) " : line.type === "subtotal" ? "(=) " : ""}{line.label}
                      </span>
                      <span className={`font-bold tabular-nums ${
                        isResult
                          ? line.value >= 0 ? "text-[#a3e635]" : "text-red-400"
                          : isRevenue ? "text-[#a3e635]" : "text-zinc-300"
                      }`}>
                        {formatBRL(line.value)}
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-white/5 overflow-hidden">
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
