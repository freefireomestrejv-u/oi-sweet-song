import { useUsoPlano } from "@/hooks/useUsoPlano";
import { Progress } from "@/components/ui/progress";
import { usePlano } from "@/hooks/usePlano";

type UsoChave = "comandas_mes" | "produtos" | "funcionarios" | "insumos" | "fichas_tecnicas" | "promocoes";

const LABELS: Record<UsoChave, string> = {
  comandas_mes: "Comandas (ciclo)",
  produtos: "Produtos",
  funcionarios: "Funcionários",
  insumos: "Insumos",
  fichas_tecnicas: "Fichas técnicas",
  promocoes: "Promoções ativas",
};

interface UsageBadgeProps {
  chave: UsoChave;
  className?: string;
}

/**
 * Shows a usage indicator like "35/100 Comandas" with a mini progress bar.
 * Hidden when plan has no limit (unlimited), plan is still loading, or data is loading.
 */
export function UsageBadge({ chave, className = "" }: UsageBadgeProps) {
  const { getUso, isLoading: countLoading } = useUsoPlano();
  const { loading: planoLoading } = usePlano();

  // Wait for both plano and counts to load
  if (planoLoading || countLoading) return null;

  const { usado, limite } = getUso(chave);

  // Don't show if unlimited
  if (limite === undefined) return null;

  const pct = limite > 0 ? Math.min((usado / limite) * 100, 100) : 0;
  const isNearLimit = pct >= 80;
  const isAtLimit = usado >= limite;

  return (
    <div className={`inline-flex items-center gap-2 rounded-xl border px-3 py-1.5 text-xs font-medium ${
      isAtLimit
        ? "border-red-500/30 bg-red-500/10 text-red-400"
        : isNearLimit
        ? "border-amber-500/30 bg-amber-500/10 text-amber-400"
        : "border-zinc-700 bg-zinc-800/50 text-zinc-400"
    } ${className}`}>
      <span className="font-bold tabular-nums">
        {usado}/{limite}
      </span>
      <span className="hidden sm:inline">{LABELS[chave]}</span>
      <div className="w-12 sm:w-16">
        <Progress
          value={pct}
          className={`h-1.5 bg-zinc-700 ${
            isAtLimit ? "[&>div]:bg-red-500" : isNearLimit ? "[&>div]:bg-amber-500" : "[&>div]:bg-primary"
          }`}
        />
      </div>
    </div>
  );
}
