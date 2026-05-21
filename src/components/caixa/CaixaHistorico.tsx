import { useState } from "react";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { usePlano } from "@/hooks/usePlano";
import { Separator } from "@/components/ui/separator";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Lock, TrendingUp, TrendingDown, CheckCircle2, ChevronDown, ChevronRight, History, SlidersHorizontal, X } from "lucide-react";
import { format } from "date-fns";
import { getDataBrasilia } from "@/utils/dataBrasilia";
import { ptBR } from "date-fns/locale";
import { Caixa } from "@/hooks/useCaixaAtivo";
import { formatBRL } from "@/utils/format";

const fmt = formatBRL;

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

type DiferencaFiltro = "todos" | "conferido" | "sobra" | "falta";

interface CaixaHistoricoProps {
  historico: HistoricoItem[];
  usuariosMap?: Map<string, string>;
}

export function CaixaHistorico({ historico, usuariosMap }: CaixaHistoricoProps) {
  const { plano } = usePlano();
  const isInicio = plano?.nome === "Início";

  // Group by month
  const monthsMap = new Map<string, HistoricoItem[]>();
  for (const h of historico) {
    const key = getMonthKey(h.fechado_em ?? h.aberto_em);
    if (!monthsMap.has(key)) monthsMap.set(key, []);
    monthsMap.get(key)!.push(h);
  }
  const months = Array.from(monthsMap.keys()).sort((a, b) => b.localeCompare(a));

  const currentMonthKey = format(getDataBrasilia(), "yyyy-MM");
  const defaultMonth = months.includes(currentMonthKey) ? currentMonthKey : (months[0] ?? "");
  const [selectedMonth, setSelectedMonth] = useState<string>(defaultMonth);
  const [filterUser, setFilterUser] = useState<string>("todos");
  const [filterDif, setFilterDif] = useState<DiferencaFiltro>("todos");
  const [filterOpen, setFilterOpen] = useState(false);

  if (historico.length === 0) return (
    <div className="flex flex-col items-center justify-center py-12 text-center space-y-2">
      <History className="h-8 w-8 text-muted-foreground/30" />
      <p className="text-sm font-medium text-muted-foreground">Nenhum caixa fechado ainda</p>
      <p className="text-xs text-muted-foreground">O histórico aparecerá aqui após o primeiro fechamento de caixa.</p>
    </div>
  );

  const rawItems = monthsMap.get(selectedMonth) ?? [];

  // Apply filters
  const items = rawItems.filter((h) => {
    if (!isInicio && filterUser !== "todos") {
      if (h.aberto_por !== filterUser && h.fechado_por !== filterUser) return false;
    }
    if (filterDif !== "todos") {
      const dif = Number(h.diferenca_dinheiro ?? 0);
      if (filterDif === "conferido" && dif !== 0) return false;
      if (filterDif === "sobra" && dif <= 0) return false;
      if (filterDif === "falta" && dif >= 0) return false;
    }
    return true;
  });

  // Collect unique users from all history
  const allUserIds = new Set<string>();
  if (!isInicio) {
    for (const h of historico) {
      if (h.aberto_por) allUserIds.add(h.aberto_por);
      if (h.fechado_por) allUserIds.add(h.fechado_por);
    }
  }

  const activeFilterCount =
    (!isInicio && filterUser !== "todos" ? 1 : 0) + (filterDif !== "todos" ? 1 : 0);

  const clearFilters = () => {
    setFilterUser("todos");
    setFilterDif("todos");
  };

  return (
    <div className="space-y-4">
      {/* Header row */}
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-semibold text-foreground flex items-center gap-2">
          <History className="h-4 w-4" /> Histórico de Caixas Fechados
        </h2>

        {/* Filter button */}
        <Popover open={filterOpen} onOpenChange={setFilterOpen}>
          <PopoverTrigger asChild>
            <Button variant="outline" size="sm" className="relative h-8 gap-1.5">
              <SlidersHorizontal className="h-3.5 w-3.5" />
              Filtrar
              {activeFilterCount > 0 && (
                <span className="absolute -top-1.5 -right-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-primary text-[10px] font-bold text-primary-foreground">
                  {activeFilterCount}
                </span>
              )}
            </Button>
          </PopoverTrigger>
          <PopoverContent align="end" className="w-64 p-4 space-y-4">
            {/* Filter by user — hidden on Início plan */}
            {!isInicio && (
              <>
                <div className="space-y-2">
                  <p className="text-xs font-semibold text-foreground">Usuário</p>
                  <div className="flex flex-col gap-1">
                    <FilterChip
                      active={filterUser === "todos"}
                      onClick={() => setFilterUser("todos")}
                      label="Todos"
                    />
                    {Array.from(allUserIds).map((uid) => (
                      <FilterChip
                        key={uid}
                        active={filterUser === uid}
                        onClick={() => setFilterUser(uid)}
                        label={usuariosMap?.get(uid) ?? uid.slice(0, 8)}
                      />
                    ))}
                  </div>
                </div>
                <Separator />
              </>
            )}

            {/* Filter by difference */}
            <div className="space-y-2">
              <p className="text-xs font-semibold text-foreground">Resultado</p>
              <div className="flex flex-col gap-1">
                {(
                  [
                    { value: "todos", label: "Todos" },
                    { value: "conferido", label: "Conferido" },
                    { value: "sobra", label: "Sobra de caixa" },
                    { value: "falta", label: "Falta de caixa" },
                  ] as { value: DiferencaFiltro; label: string }[]
                ).map(({ value, label }) => (
                  <FilterChip
                    key={value}
                    active={filterDif === value}
                    onClick={() => setFilterDif(value)}
                    label={label}
                  />
                ))}
              </div>
            </div>

            {activeFilterCount > 0 && (
              <>
                <Separator />
                <Button
                  variant="ghost"
                  size="sm"
                  className="w-full text-muted-foreground gap-1"
                  onClick={clearFilters}
                >
                  <X className="h-3.5 w-3.5" /> Limpar filtros
                </Button>
              </>
            )}
          </PopoverContent>
        </Popover>
      </div>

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
      {items.length === 0 ? (
        <p className="text-xs text-muted-foreground text-center py-4">
          Nenhum resultado para os filtros selecionados.
        </p>
      ) : (
        <div className="space-y-2">
          {items.map((h) => (
            <CaixaCard key={h.id} h={h} usuariosMap={usuariosMap} />
          ))}
        </div>
      )}
    </div>
  );
}

// Small reusable chip for filter options
function FilterChip({
  active,
  onClick,
  label,
}: {
  active: boolean;
  onClick: () => void;
  label: string;
}) {
  return (
    <button
      onClick={onClick}
      className={`w-full text-left px-3 py-1.5 rounded-md text-xs transition-colors ${
        active
          ? "bg-primary text-primary-foreground font-medium"
          : "hover:bg-muted text-muted-foreground"
      }`}
    >
      {label}
    </button>
  );
}
