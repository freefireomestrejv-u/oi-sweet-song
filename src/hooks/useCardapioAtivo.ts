import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

/**
 * Hook para buscar categorias e produtos ativos, ordenados por ordem_exibicao.
 * Preparado para uso futuro no módulo de Comandas.
 */
export function useCardapioAtivo() {
  return useQuery({
    queryKey: ["cardapio-ativo"],
    queryFn: async () => {
      const { data: categorias, error: catErr } = await supabase
        .from("categorias")
        .select("id, nome, ordem_exibicao")
        .eq("ativo", true)
        .order("ordem_exibicao");

      if (catErr) throw catErr;

      const { data: produtos, error: prodErr } = await supabase
        .from("produtos")
        .select("id, nome, preco_venda, categoria_id, ordem_exibicao")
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
