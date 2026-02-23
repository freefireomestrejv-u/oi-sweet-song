import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useUnidades } from "@/hooks/useUnidades";

export type Caixa = {
  id: string;
  estabelecimento_id: string;
  aberto_por: string;
  aberto_em: string;
  valor_inicial: number;
  status: string;
  fechado_por: string | null;
  fechado_em: string | null;
  total_dinheiro: number;
  total_credito: number;
  total_debito: number;
  total_pix: number;
  total_geral: number;
  valor_contado_dinheiro: number | null;
  diferenca_dinheiro: number | null;
};

export function useCaixaAtivo() {
  const { estabelecimentoAtivoId } = useUnidades();

  return useQuery<Caixa | null>({
    queryKey: ["caixa-ativo", estabelecimentoAtivoId],
    enabled: !!estabelecimentoAtivoId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("caixas" as any)
        .select("*")
        .eq("estabelecimento_id", estabelecimentoAtivoId!)
        .eq("status", "aberto")
        .maybeSingle();

      if (error) throw error;
      return (data as unknown) as Caixa | null;
    },
  });
}
