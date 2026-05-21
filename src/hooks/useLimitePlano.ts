import { useCallback } from "react";
import { usePlano } from "@/hooks/usePlano";
import { toast } from "sonner";

type LimiteChave =
  | "max_comandas_mes"
  | "max_produtos"
  | "max_funcionarios"
  | "max_insumos"
  | "max_fichas_tecnicas"
  | "max_promocoes";

const LIMITE_LABELS: Record<LimiteChave, string> = {
  max_comandas_mes: "comandas por mês",
  max_produtos: "produtos no cardápio",
  max_funcionarios: "funcionários",
  max_insumos: "insumos",
  max_fichas_tecnicas: "fichas técnicas",
  max_promocoes: "promoções ativas",
};

/**
 * Hook to check plan usage limits before creating new items.
 * Returns `podecriar(chave, countAtual)` — returns true if OK, false + toast if blocked.
 */
export function useLimitePlano() {
  const { getLimite, plano } = usePlano();

  const podeCriar = useCallback(
    (chave: LimiteChave, countAtual: number): boolean => {
      const limite = getLimite(chave);
      if (limite === undefined) return true; // sem limite definido
      if (countAtual >= limite) {
        toast.error(
          `Seu plano ${plano?.nome ?? ""} permite até ${limite} ${LIMITE_LABELS[chave]}. Faça upgrade para continuar.`,
          { duration: 5000 }
        );
        return false;
      }
      return true;
    },
    [getLimite, plano]
  );

  const getLimiteValor = useCallback(
    (chave: LimiteChave): number | undefined => getLimite(chave),
    [getLimite]
  );

  return { podeCriar, getLimiteValor };
}
