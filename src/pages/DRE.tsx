import { useState, useEffect, useCallback } from "react";
import { Navigate } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import { useUnidades } from "@/hooks/useUnidades";
import { supabase } from "@/integrations/supabase/client";
import { formatBRL } from "@/utils/format";
import { format, startOfMonth, endOfMonth, subDays } from "date-fns";
import { ptBR } from "date-fns/locale";
import { ArrowLeft, TrendingUp, TrendingDown, Minus } from "lucide-react";
import { useNavigate } from "react-router-dom";

interface DRELine {
  label: string;
  value: number;
  pct: number;
  type: "revenue" | "expense" | "subtotal" | "result";
}

type Periodo = "ciclo" | "30dias" | string; // string = "YYYY-MM"

export default function DRE() {
  const { usuario, loading } = useAuth();
  const { estabelecimentoAtivoId } = useUnidades();
  const navigate = useNavigate();
  const [periodo, setPeriodo] = useState<Periodo>("ciclo");
  const [lines, setLines] = useState<DRELine[]>([]);
  const [loadingData, setLoadingData] = useState(true);
  const [meses, setMeses] = useState<string[]>([]);

  // Generate last 12 months for selector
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

      // 1. Get financial config
      const { data: cfg } = await supabase
        .from("configuracoes_financeiras")
        .select("taxa_credito_percentual, taxa_debito_percentual, tipo_imposto, percentual_imposto, valor_das, dia_fechamento")
        .eq("estabelecimento_id", estabId)
        .limit(1)
        .maybeSingle();

      const config = cfg as any ?? {};
      const dia = config.dia_fechamento ?? 1;

      // 2. Calculate date range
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
        // specific month "YYYY-MM"
        const [y, m] = periodo.split("-").map(Number);
        inicio = new Date(y, m - 1, 1);
        fim = endOfMonth(inicio);
      }

      const inicioISO = inicio.toISOString();
      const fimISO = fim.toISOString();
      const inicioDate = format(inicio, "yyyy-MM-dd");
      const fimDate = format(fim, "yyyy-MM-dd");

      // 3. Fetch all data in parallel
      const [pagRes, comandasRes, fixosRes, varRes] = await Promise.all([
        supabase.from("pagamentos")
          .select("valor, metodo")
          .eq("estabelecimento_id", estabId)
          .gte("criado_em", inicioISO)
          .lte("criado_em", fimISO),
        supabase.from("comandas")
          .select("id, valor_total, comanda_itens(quantidade, preco_unitario, produto_id)")
          .eq("estabelecimento_id", estabId)
          .eq("status", "fechada")
          .gte("closed_at", inicioISO)
          .lte("closed_at", fimISO),
        supabase.from("gastos_fixos")
          .select("valor")
          .eq("estabelecimento_id", estabId)
          .eq("ativo", true),
        supabase.from("gastos_variaveis")
          .select("valor")
          .eq("estabelecimento_id", estabId)
          .gte("data_referencia", inicioDate)
          .lte("data_referencia", fimDate),
      ]);

      const pags = pagRes.data ?? [];
      const comandas = comandasRes.data ?? [];

      // Faturamento total
      const faturamento = pags.reduce((s, p: any) => s + Number(p.valor), 0);

      // Taxas de cartão
      const totalCredito = pags.filter((p: any) => p.metodo === "credito").reduce((s, p: any) => s + Number(p.valor), 0);
      const totalDebito = pags.filter((p: any) => p.metodo === "debito").reduce((s, p: any) => s + Number(p.valor), 0);
      const taxaCredito = totalCredito * (Number(config.taxa_credito_percentual ?? 0) / 100);
      const taxaDebito = totalDebito * (Number(config.taxa_debito_percentual ?? 0) / 100);
      const totalTaxas = taxaCredito + taxaDebito;

      const faturamentoLiquido = faturamento - totalTaxas;

      // CPV — get product costs
      const produtoIds = new Set<string>();
      (comandas as any[]).forEach(c => {
        (c.comanda_itens ?? []).forEach((i: any) => produtoIds.add(i.produto_id));
      });
      let cpv = 0;
      if (produtoIds.size > 0) {
        const { data: produtos } = await supabase
          .from("produtos")
          .select("id, preco_custo")
          .in("id", Array.from(produtoIds));
        const custoMap = new Map((produtos ?? []).map((p: any) => [p.id, Number(p.preco_custo)]));
        (comandas as any[]).forEach(c => {
          (c.comanda_itens ?? []).forEach((i: any) => {
            cpv += (custoMap.get(i.produto_id) ?? 0) * Number(i.quantidade);
          });
        });
      }

      const lucroBruto = faturamentoLiquido - cpv;

      // Imposto
      let imposto = 0;
      if (config.tipo_imposto === "percentual") imposto = faturamento * (Number(config.percentual_imposto ?? 0) / 100);
      else if (config.tipo_imposto === "fixo") imposto = Number(config.valor_das ?? 0);

      // Gastos
      const gastosFixos = (fixosRes.data ?? []).reduce((s, g: any) => s + Number(g.valor), 0);
      const gastosVar = (varRes.data ?? []).reduce((s, g: any) => s + Number(g.valor), 0);

      const lucroLiquido = lucroBruto - imposto - gastosFixos - gastosVar;

      // Build lines
      const pct = (v: number) => faturamento > 0 ? (v / faturamento) * 100 : 0;
      setLines([
        { label: "Faturamento Total", value: faturamento, pct: 100, type: "revenue" },
        { label: "(-) Taxas de Cartão", value: totalTaxas, pct: pct(totalTaxas), type: "expense" },
        { label: "(=) Faturamento Líquido", value: faturamentoLiquido, pct: pct(faturamentoLiquido), type: "subtotal" },
        { label: "(-) Custo dos Produtos Vendidos", value: cpv, pct: pct(cpv), type: "expense" },
        { label: "(=) Lucro Bruto", value: lucroBruto, pct: pct(lucroBruto), type: "subtotal" },
        { label: "(-) Impostos", value: imposto, pct: pct(imposto), type: "expense" },
        { label: "(-) Gastos Fixos", value: gastosFixos, pct: pct(gastosFixos), type: "expense" },
        { label: "(-) Gastos Variáveis", value: gastosVar, pct: pct(gastosVar), type: "expense" },
        { label: "(=) Lucro Líquido", value: lucroLiquido, pct: pct(lucroLiquido), type: "result" },
      ]);
    } catch {
      // silent
    } finally {
      setLoadingData(false);
    }
  }, [usuario, estabelecimentoAtivoId, periodo]);

  useEffect(() => { fetchDRE(); }, [fetchDRE]);

  if (loading) return (
    <div className="min-h-screen bg-background flex items-center justify-center">
      <div className="h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" />
    </div>
  );
  if (!usuario) return <Navigate to="/login" replace />;

  return (
    <div className="min-h-screen bg-background p-4 text-foreground sm:p-6 lg:p-8">
      <div className="mx-auto max-w-3xl">
        {/* Header */}
        <header className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <button
              onClick={() => navigate("/")}
              className="flex h-10 w-10 items-center justify-center rounded-full border border-border bg-card text-muted-foreground hover:text-foreground transition-colors"
            >
              <ArrowLeft className="h-4 w-4" />
            </button>
            <div>
              <h1 className="text-2xl font-bold">DRE</h1>
              <p className="text-xs text-muted-foreground">Demonstrativo de Resultado</p>
            </div>
          </div>

          {/* Period selector */}
          <select
            value={periodo}
            onChange={e => setPeriodo(e.target.value)}
            className="h-10 rounded-xl border border-border bg-card px-3 text-sm text-foreground focus:ring-2 focus:ring-ring"
          >
            <option value="ciclo">Ciclo Atual</option>
            <option value="30dias">Últimos 30 dias</option>
            {meses.map(m => (
              <option key={m} value={m}>
                {format(new Date(m + "-01"), "MMMM yyyy", { locale: ptBR })}
              </option>
            ))}
          </select>
        </header>

        {/* DRE Table */}
        {loadingData ? (
          <div className="flex items-center justify-center py-20">
            <div className="h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" />
          </div>
        ) : (
          <div className="rounded-2xl border border-border bg-card overflow-hidden">
            {lines.map((line, i) => {
              const isResult = line.type === "result";
              const isSubtotal = line.type === "subtotal";
              const isRevenue = line.type === "revenue";
              const positive = line.value >= 0;

              return (
                <div
                  key={i}
                  className={`flex items-center justify-between px-4 py-3.5 sm:px-6 border-b border-border last:border-b-0 transition-colors ${
                    isResult
                      ? positive
                        ? "bg-emerald-500/10"
                        : "bg-destructive/10"
                      : isSubtotal
                      ? "bg-muted/30"
                      : isRevenue
                      ? "bg-primary/5"
                      : ""
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    {isResult ? (
                      positive ? (
                        <TrendingUp className="h-4 w-4 text-emerald-400 shrink-0" />
                      ) : (
                        <TrendingDown className="h-4 w-4 text-destructive shrink-0" />
                      )
                    ) : line.type === "expense" ? (
                      <Minus className="h-3 w-3 text-muted-foreground shrink-0" />
                    ) : null}
                    <span
                      className={`text-sm truncate ${
                        isResult
                          ? "font-bold text-base"
                          : isSubtotal
                          ? "font-semibold text-foreground"
                          : isRevenue
                          ? "font-semibold text-foreground"
                          : "text-muted-foreground"
                      }`}
                    >
                      {line.label}
                    </span>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    <span
                      className={`text-xs px-2 py-0.5 rounded-md ${
                        isResult
                          ? positive
                            ? "bg-emerald-500/20 text-emerald-400"
                            : "bg-destructive/20 text-destructive"
                          : "bg-muted text-muted-foreground"
                      }`}
                    >
                      {line.pct.toFixed(1)}%
                    </span>
                    <span
                      className={`text-sm font-mono tabular-nums ${
                        isResult
                          ? positive
                            ? "font-bold text-emerald-400 text-base"
                            : "font-bold text-destructive text-base"
                          : isSubtotal
                          ? "font-semibold text-foreground"
                          : "text-muted-foreground"
                      }`}
                    >
                      {line.type === "expense" ? "- " : ""}
                      {formatBRL(Math.abs(line.value))}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
