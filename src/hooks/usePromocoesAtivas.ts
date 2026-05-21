import { useQuery } from "@tanstack/react-query";
import { getDataBrasilia } from "@/utils/dataBrasilia";
import { supabase } from "@/integrations/supabase/client";
import { useUnidades } from "@/hooks/useUnidades";

type PromoAtiva = {
  id: string;
  percentual_desconto: number;
  abrangencia: string;
  promocao_produtos: { produto_id: string }[];
};

/**
 * Hook to fetch currently active promotions for the active establishment.
 * Returns a helper function `getDesconto(produtoId)` that returns the discount % or 0.
 */
export function usePromocoesAtivas() {
  const { estabelecimentoAtivoId } = useUnidades();

  const { data: promocoes = [] } = useQuery({
    queryKey: ["promocoes-ativas", estabelecimentoAtivoId],
    enabled: !!estabelecimentoAtivoId,
    refetchInterval: 60_000, // refresh every minute to catch expirations
    queryFn: async () => {
      const now = getDataBrasilia().toISOString();
      const { data, error } = await supabase
        .from("promocoes")
        .select("id, percentual_desconto, abrangencia, promocao_produtos(produto_id)")
        .eq("estabelecimento_id", estabelecimentoAtivoId!)
        .eq("status", "ativa")
        .lte("inicio_em", now)
        .gte("fim_em", now);
      if (error) throw error;
      return (data ?? []) as PromoAtiva[];
    },
  });

  /**
   * Returns the highest active discount percentage for a given product, or 0.
   */
  const getDesconto = (produtoId: string): number => {
    let maxDesconto = 0;
    for (const promo of promocoes) {
      if (promo.abrangencia === "todos") {
        maxDesconto = Math.max(maxDesconto, promo.percentual_desconto);
      } else {
        if (promo.promocao_produtos.some(pp => pp.produto_id === produtoId)) {
          maxDesconto = Math.max(maxDesconto, promo.percentual_desconto);
        }
      }
    }
    return maxDesconto;
  };

  return { promocoes, getDesconto };
}
