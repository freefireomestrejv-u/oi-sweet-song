import { useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useUnidades } from "@/hooks/useUnidades";
import { usePlano } from "@/hooks/usePlano";
import { getCicloAtual } from "@/utils/cicloFinanceiro";
import { getDataBrasilia } from "@/utils/dataBrasilia";

type UsoCounts = {
  comandas_mes: number;
  produtos: number;
  funcionarios: number;
  insumos: number;
  fichas_tecnicas: number;
  promocoes: number;
};

/**
 * Fetches current usage counts and returns them alongside plan limits.
 * Monthly counts (comandas) are scoped to the current financial cycle.
 */
export function useUsoPlano() {
  const { usuario } = useAuth();
  const { estabelecimentoAtivoId } = useUnidades();
  const { plano, getLimite, loading: planoLoading } = usePlano();

  const estabId = estabelecimentoAtivoId ?? usuario?.estabelecimento_id;

  const queryClient = useQueryClient();

  // Realtime: invalidate on changes to key tables
  useEffect(() => {
    if (!estabId) return;
    const channel = supabase
      .channel("uso-plano-realtime")
      .on("postgres_changes", { event: "*", schema: "public", table: "comandas" }, () => {
        queryClient.invalidateQueries({ queryKey: ["uso-plano", estabId] });
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "produtos" }, () => {
        queryClient.invalidateQueries({ queryKey: ["uso-plano", estabId] });
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "usuarios" }, () => {
        queryClient.invalidateQueries({ queryKey: ["uso-plano", estabId] });
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "insumos" }, () => {
        queryClient.invalidateQueries({ queryKey: ["uso-plano", estabId] });
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "preparos" }, () => {
        queryClient.invalidateQueries({ queryKey: ["uso-plano", estabId] });
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "promocoes" }, () => {
        queryClient.invalidateQueries({ queryKey: ["uso-plano", estabId] });
      })
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [estabId, queryClient]);

  const { data: counts, isLoading } = useQuery({
    queryKey: ["uso-plano", estabId],
    enabled: !!estabId && !planoLoading,
    
    refetchInterval: 60_000,
    queryFn: async (): Promise<UsoCounts> => {
      // 1. Get dia_fechamento for cycle calculation
      const { data: configFin } = await supabase
        .from("configuracoes_financeiras")
        .select("dia_fechamento")
        .eq("estabelecimento_id", estabId!)
        .maybeSingle();

      const diaFechamento = configFin?.dia_fechamento ?? 1;
      const ciclo = getCicloAtual(diaFechamento, getDataBrasilia());

      // Run all counts in parallel
      const [comandasRes, produtosRes, funcRes, insumosRes, preparosRes, promoRes] = await Promise.all([
        supabase
          .from("comandas")
          .select("id", { count: "exact", head: true })
          .eq("estabelecimento_id", estabId!)
          .gte("created_at", ciclo.inicio.toISOString())
          .lte("created_at", ciclo.fim.toISOString()),
        supabase
          .from("produtos")
          .select("id", { count: "exact", head: true })
          .eq("estabelecimento_id", estabId!)
          .eq("ativo", true),
        supabase
          .from("usuarios")
          .select("id", { count: "exact", head: true })
          .eq("estabelecimento_id", estabId!)
          .eq("tipo", "atendente"),
        supabase
          .from("insumos")
          .select("id", { count: "exact", head: true })
          .eq("estabelecimento_id", estabId!),
        supabase
          .from("preparos")
          .select("id", { count: "exact", head: true })
          .eq("estabelecimento_id", estabId!),
        supabase
          .from("promocoes")
          .select("id", { count: "exact", head: true })
          .eq("estabelecimento_id", estabId!)
          .eq("status", "ativa"),
      ]);

      return {
        comandas_mes: comandasRes.count ?? 0,
        produtos: produtosRes.count ?? 0,
        funcionarios: funcRes.count ?? 0,
        insumos: insumosRes.count ?? 0,
        fichas_tecnicas: preparosRes.count ?? 0,
        promocoes: promoRes.count ?? 0,
      };
    },
  });

  const getUso = (chave: keyof UsoCounts): { usado: number; limite: number | undefined } => {
    const limiteMap: Record<keyof UsoCounts, string> = {
      comandas_mes: "max_comandas_mes",
      produtos: "max_produtos",
      funcionarios: "max_funcionarios",
      insumos: "max_insumos",
      fichas_tecnicas: "max_fichas_tecnicas",
      promocoes: "max_promocoes",
    };
    const limite = getLimite(limiteMap[chave] as any);
    return {
      usado: counts?.[chave] ?? 0,
      limite,
    };
  };

  return { getUso, counts, isLoading: isLoading || planoLoading, plano };
}
