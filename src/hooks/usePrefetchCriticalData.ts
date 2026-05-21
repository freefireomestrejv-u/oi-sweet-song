import { useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { getDataBrasilia } from "@/utils/dataBrasilia";
import { getCicloAtual } from "@/utils/cicloFinanceiro";
import { format } from "date-fns";

/**
 * Prefetches data for ALL major pages after login so every tab opens instantly.
 * Uses the global staleTime (5 min) — data stays cached across navigations.
 */
export function usePrefetchCriticalData(estabelecimentoId: string | undefined | null) {
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!estabelecimentoId) return;

    // Wave 1 — critical (500ms): pages the user hits first
    const timer1 = setTimeout(() => {
      prefetchWave1(queryClient, estabelecimentoId);
    }, 500);

    // Wave 2 — secondary (2s): remaining pages
    const timer2 = setTimeout(() => {
      prefetchWave2(queryClient, estabelecimentoId);
    }, 2000);

    return () => {
      clearTimeout(timer1);
      clearTimeout(timer2);
    };
  }, [estabelecimentoId, queryClient]);
}

function prefetchWave1(qc: ReturnType<typeof useQueryClient>, eid: string) {
  // Comandas abertas
  qc.prefetchQuery({
    queryKey: ["comandas", eid],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("comandas")
        .select("*")
        .eq("estabelecimento_id", eid)
        .eq("status", "aberta")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });

  // Comandas abertas (count/totals)
  qc.prefetchQuery({
    queryKey: ["comandas-abertas", eid],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("comandas")
        .select("id, valor_total, nome_cliente, numero_mesa, numero, created_at")
        .eq("estabelecimento_id", eid)
        .eq("status", "aberta")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });

  // Caixa ativo
  qc.prefetchQuery({
    queryKey: ["caixa-ativo", eid],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("caixas")
        .select("*")
        .eq("estabelecimento_id", eid)
        .eq("status", "aberto")
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });

  // Dashboard financeiro
  qc.prefetchQuery({
    queryKey: ["dashboard-financeiro", eid],
    queryFn: async () => {
      const hoje = getDataBrasilia();
      const configRes = await supabase.from("configuracoes_financeiras")
        .select("tipo_imposto, percentual_imposto, valor_das, dia_fechamento, taxa_credito_percentual, taxa_debito_percentual")
        .eq("estabelecimento_id", eid)
        .limit(1).maybeSingle();
      const cfg = configRes.data as any;
      const dia = cfg?.dia_fechamento ?? 1;
      const ciclo = getCicloAtual(dia);

      const [pagRes, fixosRes, variaveisRes, abertas] = await Promise.all([
        supabase.from("pagamentos").select("valor, criado_em, metodo").eq("estabelecimento_id", eid).gte("criado_em", ciclo.inicio.toISOString()).lte("criado_em", ciclo.fim.toISOString()),
        supabase.from("gastos_fixos").select("valor, descricao").eq("estabelecimento_id", eid).eq("ativo", true),
        supabase.from("gastos_variaveis").select("valor, descricao, data_referencia").eq("estabelecimento_id", eid).gte("data_referencia", format(ciclo.inicio, "yyyy-MM-dd")).lte("data_referencia", format(ciclo.fim, "yyyy-MM-dd")),
        supabase.from("comandas").select("id", { count: "exact", head: true }).eq("estabelecimento_id", eid).eq("status", "aberta"),
      ]);

      return { pagamentos: pagRes.data, fixos: fixosRes.data, variaveis: variaveisRes.data, comandasAbertas: abertas.count, config: cfg };
    },
  });
}

function prefetchWave2(qc: ReturnType<typeof useQueryClient>, eid: string) {
  // Produtos (Cardápio page)
  qc.prefetchQuery({
    queryKey: ["produtos", eid],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("produtos")
        .select("*")
        .eq("estabelecimento_id", eid)
        .order("ordem_exibicao", { ascending: true });
      if (error) throw error;
      return data;
    },
  });

  // Categorias (Cardápio page)
  qc.prefetchQuery({
    queryKey: ["categorias", eid],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("categorias")
        .select("*")
        .eq("estabelecimento_id", eid)
        .order("ordem_exibicao", { ascending: true });
      if (error) throw error;
      return data;
    },
  });

  // Insumos
  qc.prefetchQuery({
    queryKey: ["insumos", eid],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("insumos")
        .select("*")
        .eq("estabelecimento_id", eid)
        .order("nome");
      if (error) throw error;
      return data;
    },
  });

  // Estoque
  qc.prefetchQuery({
    queryKey: ["estoque-produtos", eid],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("produtos")
        .select("id, nome, preco_venda, controla_estoque, estoque:estoque(quantidade_atual)")
        .eq("estabelecimento_id", eid)
        .eq("ativo", true)
        .eq("controla_estoque", true)
        .order("nome");
      if (error) throw error;
      return data;
    },
  });

  // Caixas histórico
  qc.prefetchQuery({
    queryKey: ["caixas-historico", eid],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("caixas")
        .select("*")
        .eq("estabelecimento_id", eid)
        .order("aberto_em", { ascending: false })
        .limit(20);
      if (error) throw error;
      return data;
    },
  });

  // Fiado clientes
  qc.prefetchQuery({
    queryKey: ["fiado-clientes", eid],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("fiado_clientes")
        .select("*")
        .eq("estabelecimento_id", eid)
        .order("nome");
      if (error) throw error;
      return data;
    },
  });

  // Estabelecimento config (used by Comandas, NovaComanda)
  qc.prefetchQuery({
    queryKey: ["estabelecimento-config", eid],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("estabelecimentos")
        .select("estilo_comanda, momento_identificacao, total_mesas, usa_kds, sub_modo_balcao")
        .eq("id", eid)
        .single();
      if (error) throw error;
      return data;
    },
  });

  // Atendentes (used by Comandas filters)
  qc.prefetchQuery({
    queryKey: ["atendentes", eid],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("usuarios")
        .select("id, nome")
        .eq("estabelecimento_id", eid)
        .eq("ativo", true);
      if (error) throw error;
      return data;
    },
  });

  // Preparos
  qc.prefetchQuery({
    queryKey: ["preparos", eid],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("preparos")
        .select("*")
        .eq("estabelecimento_id", eid)
        .order("nome");
      if (error) throw error;
      return data;
    },
  });
}
