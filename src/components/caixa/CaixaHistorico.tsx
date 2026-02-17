import { useState } from "react";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Lock, TrendingUp, TrendingDown, CheckCircle2, ChevronDown, ChevronRight, History } from "lucide-react";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { Caixa } from "@/hooks/useCaixaAtivo";

function fmt(val: number) {
  return `R$ ${Number(val).toFixed(2)}`;
}

function getMonthKey(dateStr: string) {
  return format(new Date(dateStr), "yyyy-MM");
}

function getMonthLabel(monthKey: string) {
  const [year, month] = monthKey.split("-");
  const date = new Date(Number(year), Number(month) - 1, 1);
  return format(date, "MMMM 'de' yyyy", { locale: ptBR });
}

type HistoricoItem = Caixa & { [key: string]: any };

interface DiferencaBadgeProps {
  dif: number;
}

function DiferencaBadge({ dif }: DiferencaBadgeProps) {
  if (dif === 0) {
    return (
      <Badge className="flex items-center gap-1 bg-[hsl(142,71%,45%)] text-white border-transparent hover:bg-[hsl(142,71%,40%)]">
        <CheckCircle2 className="h-3 w-3" /> Conferido
      </Badge>
    );
  }
  if (dif > 0) {
    return (
      <Badge className="flex items-center gap-1 bg-[hsl(45,93%,47%)] text-[hsl(45,93%,10%)] border-transparent hover:bg-[hsl(45,93%,42%)]">
        <TrendingUp className="h-3 w-3" /> +{fmt(dif)}
      </Badge>
    );
  }
  return (
    <Badge variant="destructive" className="flex items-center gap-1">
      <TrendingDown className="h-3 w-3" /> {fmt(dif)}
    </Badge>
  );
}

interface CaixaCardProps {
  h: HistoricoItem;
  usuariosMap?: Map<string, string>;
}

function CaixaCard({ h, usuariosMap }: CaixaCardProps) {
  const [expanded, setExpanded] = useState(false);
  const dif = Number(h.diferenca_dinheiro ?? 0);
  const esperado = Number(h.valor_inicial) + Number(h.total_dinheiro);

  return (
    <Card
      className="cursor-pointer transition-colors hover:bg-muted/30"
      onClick={() => setExpanded((v) => !v)}
    >
      {/* Collapsed header — always visible */}
      <CardHeader className="py-3 px-4">
        <div className="flex items-center gap-3">
          <Lock className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
          <span className="text-sm font-medium text-foreground flex-1">
            {h.fechado_em
              ? format(new Date(h.fechado_em), "dd/MM/yyyy 'às' HH:mm", { locale: ptBR })
              : "—"}
          </span>
          <DiferencaBadge dif={dif} />
          {expanded ? (
            <ChevronDown className="h-4 w-4 text-muted-foreground shrink-0" />
          ) : (
            <ChevronRight className="h-4 w-4 text-muted-foreground shrink-0" />
          )}
        </div>
      </CardHeader>

      {/* Expanded details */}
      {expanded && (
        <CardContent className="px-4 pb-4 space-y-3 text-sm" onClick={(e) => e.stopPropagation()}>
          <Separator />

          {/* Responsáveis */}
          <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-xs">
            <span className="text-muted-foreground">Aberto por</span>
            <span className="text-right font-medium text-foreground">
              {usuariosMap?.get(h.aberto_por) ?? "—"}
            </span>
            <span className="text-muted-foreground">Abertura</span>
            <span className="text-right text-foreground">
              {format(new Date(h.aberto_em), "dd/MM HH:mm", { locale: ptBR })}
            </span>
            <span className="text-muted-foreground">Fechado por</span>
            <span className="text-right font-medium text-foreground">
              {h.fechado_por ? (usuariosMap?.get(h.fechado_por) ?? "—") : "—"}
            </span>
          </div>

          <Separator />

          {/* Totais por forma de pagamento */}
          <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-xs">
            <span className="text-muted-foreground">Fundo inicial</span>
            <span className="text-right font-medium text-foreground">{fmt(h.valor_inicial)}</span>
            <span className="text-muted-foreground">Dinheiro</span>
            <span className="text-right text-foreground">{fmt(h.total_dinheiro)}</span>
            <span className="text-muted-foreground">Crédito</span>
            <span className="text-right text-foreground">{fmt(h.total_credito)}</span>
            <span className="text-muted-foreground">Débito</span>
            <span className="text-right text-foreground">{fmt(h.total_debito)}</span>
            <span className="text-muted-foreground">PIX</span>
            <span className="text-right text-foreground">{fmt(h.total_pix)}</span>
            <span className="text-muted-foreground font-semibold">Total Geral</span>
            <span className="text-right font-bold text-foreground">{fmt(h.total_geral)}</span>
          </div>

          <Separator />

          {/* Conferência de dinheiro */}
          <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-xs">
            <span className="text-muted-foreground">Esperado em caixa</span>
            <span className="text-right font-medium text-foreground">{fmt(esperado)}</span>
            <span className="text-muted-foreground">Valor contado</span>
            <span className="text-right text-foreground">
              {h.valor_contado_dinheiro != null ? fmt(h.valor_contado_dinheiro) : "—"}
            </span>
            <span className="text-muted-foreground font-semibold">Diferença</span>
            <span
              className={`text-right font-bold ${
                dif < 0
                  ? "text-destructive"
                  : dif > 0
                  ? "text-[hsl(45,93%,35%)]"
                  : "text-[hsl(142,71%,35%)]"
              }`}
            >
              {dif >= 0 ? "+" : ""}
              {fmt(dif)}
            </span>
          </div>
        </CardContent>
      )}
    </Card>
  );
}

interface CaixaHistoricoProps {
  historico: HistoricoItem[];
  usuariosMap?: Map<string, string>;
}

export function CaixaHistorico({ historico, usuariosMap }: CaixaHistoricoProps) {
  // Group by month
  const monthsMap = new Map<string, HistoricoItem[]>();
  for (const h of historico) {
    const key = getMonthKey(h.fechado_em ?? h.aberto_em);
    if (!monthsMap.has(key)) monthsMap.set(key, []);
    monthsMap.get(key)!.push(h);
  }
  const months = Array.from(monthsMap.keys()).sort((a, b) => b.localeCompare(a));

  const [selectedMonth, setSelectedMonth] = useState<string>(months[0] ?? "");

  if (historico.length === 0) return null;

  const items = monthsMap.get(selectedMonth) ?? [];

  return (
    <div className="space-y-4">
      <h2 className="text-sm font-semibold text-foreground flex items-center gap-2">
        <History className="h-4 w-4" /> Histórico de Caixas Fechados
      </h2>

      {/* Month selector */}
      <div className="flex flex-wrap gap-2">
        {months.map((m) => (
          <button
            key={m}
            onClick={() => setSelectedMonth(m)}
            className={`px-3 py-1.5 rounded-full text-xs font-medium transition-colors border ${
              selectedMonth === m
                ? "bg-primary text-primary-foreground border-primary"
                : "bg-background text-muted-foreground border-border hover:bg-muted"
            }`}
          >
            {getMonthLabel(m)}
          </button>
        ))}
      </div>

      {/* Cards for selected month */}
      <div className="space-y-2">
        {items.map((h) => (
          <CaixaCard key={h.id} h={h} usuariosMap={usuariosMap} />
        ))}
      </div>
    </div>
  );
}
