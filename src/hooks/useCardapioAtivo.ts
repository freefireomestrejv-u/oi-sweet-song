import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useUnidades } from "@/hooks/useUnidades";

/**
 * Hook para buscar categorias e produtos ativos, ordenados por ordem_exibicao.
 * Filtra por estabelecimento ativo (multi-unidade).
 */
export function useCardapioAtivo() {
  const { estabelecimentoAtivoId } = useUnidades();

  return useQuery({
    queryKey: ["cardapio-ativo", estabelecimentoAtivoId],
    enabled: !!estabelecimentoAtivoId,
    queryFn: async () => {
      const { data: categorias, error: catErr } = await supabase
        .from("categorias")
        .select("id, nome, ordem_exibicao")
        .eq("estabelecimento_id", estabelecimentoAtivoId!)
        .eq("ativo", true)
        .order("ordem_exibicao");

      if (catErr) throw catErr;

      const { data: produtos, error: prodErr } = await supabase
        .from("produtos")
        .select("id, nome, preco_venda, categoria_id, ordem_exibicao")
        .eq("estabelecimento_id", estabelecimentoAtivoId!)
        .eq("ativo", true)
        .order("ordem_exibicao");

      if (prodErr) throw prodErr;

      return categorias.map((cat) => ({
        ...cat,
        produtos: produtos.filter((p) => p.categoria_id === cat.id),
      }));
    },
  });
}
