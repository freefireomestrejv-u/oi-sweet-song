
-- ============================================================
-- RELATÓRIOS: Funções SQL otimizadas com agregações no banco
-- ============================================================

-- 1. Resumo Geral
CREATE OR REPLACE FUNCTION public.get_relatorio_resumo(
  p_data_inicio date,
  p_data_fim date
)
RETURNS TABLE(
  total_faturado numeric,
  qtd_comandas   bigint,
  ticket_medio   numeric
)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT
    COALESCE(SUM(valor_total), 0),
    COUNT(*),
    CASE WHEN COUNT(*) > 0 THEN COALESCE(SUM(valor_total), 0) / COUNT(*) ELSE 0 END
  FROM public.comandas
  WHERE estabelecimento_id = get_user_estabelecimento_id()
    AND status = 'fechada'
    AND closed_at >= p_data_inicio::timestamptz
    AND closed_at <  (p_data_fim + INTERVAL '1 day');
$$;

-- 2. Faturamento por Forma de Pagamento
CREATE OR REPLACE FUNCTION public.get_relatorio_pagamentos(
  p_data_inicio date,
  p_data_fim date
)
RETURNS TABLE(
  forma_pagamento text,
  total           numeric,
  percentual      numeric
)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  WITH totais AS (
    SELECT
      COALESCE(forma_pagamento, 'outros') AS forma,
      SUM(valor_total) AS total
    FROM public.comandas
    WHERE estabelecimento_id = get_user_estabelecimento_id()
      AND status = 'fechada'
      AND closed_at >= p_data_inicio::timestamptz
      AND closed_at <  (p_data_fim + INTERVAL '1 day')
    GROUP BY forma_pagamento
  ),
  grand_total AS (SELECT COALESCE(SUM(total), 0) AS gt FROM totais)
  SELECT
    t.forma,
    t.total,
    CASE WHEN gt.gt > 0 THEN ROUND((t.total / gt.gt * 100)::numeric, 1) ELSE 0 END
  FROM totais t, grand_total gt
  ORDER BY t.total DESC;
$$;

-- 3. Produtos Mais Vendidos (TOP 10)
CREATE OR REPLACE FUNCTION public.get_relatorio_produtos(
  p_data_inicio date,
  p_data_fim date
)
RETURNS TABLE(
  nome_produto     text,
  quantidade_total bigint,
  total_faturado   numeric
)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT
    ci.nome_produto,
    SUM(ci.quantidade)::bigint,
    SUM(ci.subtotal)
  FROM public.comanda_itens ci
  JOIN public.comandas c ON c.id = ci.comanda_id
  WHERE c.estabelecimento_id = get_user_estabelecimento_id()
    AND c.status = 'fechada'
    AND c.closed_at >= p_data_inicio::timestamptz
    AND c.closed_at <  (p_data_fim + INTERVAL '1 day')
  GROUP BY ci.nome_produto
  ORDER BY SUM(ci.quantidade) DESC
  LIMIT 10;
$$;

-- 4. Performance por Atendente
CREATE OR REPLACE FUNCTION public.get_relatorio_atendentes(
  p_data_inicio date,
  p_data_fim date
)
RETURNS TABLE(
  nome         text,
  qtd_comandas bigint,
  total_vendido numeric,
  ticket_medio  numeric
)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT
    u.nome,
    COUNT(c.id)::bigint,
    COALESCE(SUM(c.valor_total), 0),
    CASE WHEN COUNT(c.id) > 0
         THEN COALESCE(SUM(c.valor_total), 0) / COUNT(c.id)
         ELSE 0 END
  FROM public.comandas c
  JOIN public.usuarios u ON u.id = c.criada_por
  WHERE c.estabelecimento_id = get_user_estabelecimento_id()
    AND c.status = 'fechada'
    AND c.closed_at >= p_data_inicio::timestamptz
    AND c.closed_at <  (p_data_fim + INTERVAL '1 day')
  GROUP BY u.nome
  ORDER BY SUM(c.valor_total) DESC;
$$;

-- 5. Caixas Fechados no Período
CREATE OR REPLACE FUNCTION public.get_relatorio_caixa(
  p_data_inicio date,
  p_data_fim date
)
RETURNS TABLE(
  id                     uuid,
  aberto_em              timestamptz,
  fechado_em             timestamptz,
  valor_inicial          numeric,
  total_dinheiro         numeric,
  total_credito          numeric,
  total_debito           numeric,
  total_pix              numeric,
  total_geral            numeric,
  diferenca_dinheiro     numeric,
  valor_contado_dinheiro numeric
)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT
    cx.id,
    cx.aberto_em,
    cx.fechado_em,
    cx.valor_inicial,
    cx.total_dinheiro,
    cx.total_credito,
    cx.total_debito,
    cx.total_pix,
    cx.total_geral,
    cx.diferenca_dinheiro,
    cx.valor_contado_dinheiro
  FROM public.caixas cx
  WHERE cx.estabelecimento_id = get_user_estabelecimento_id()
    AND cx.status = 'fechado'
    AND cx.fechado_em >= p_data_inicio::timestamptz
    AND cx.fechado_em <  (p_data_fim + INTERVAL '1 day')
  ORDER BY cx.fechado_em DESC;
$$;
