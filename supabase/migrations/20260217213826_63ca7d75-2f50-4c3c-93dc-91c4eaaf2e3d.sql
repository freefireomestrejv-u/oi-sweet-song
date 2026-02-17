-- Update report functions to support optional attendant filter

CREATE OR REPLACE FUNCTION public.get_relatorio_resumo(p_data_inicio date, p_data_fim date, p_usuario_id uuid DEFAULT NULL)
 RETURNS TABLE(total_faturado numeric, qtd_comandas bigint, ticket_medio numeric)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT
    COALESCE(SUM(valor_total), 0),
    COUNT(*),
    CASE WHEN COUNT(*) > 0 THEN COALESCE(SUM(valor_total), 0) / COUNT(*) ELSE 0 END
  FROM public.comandas
  WHERE estabelecimento_id = get_user_estabelecimento_id()
    AND status = 'fechada'
    AND closed_at >= p_data_inicio::timestamptz
    AND closed_at <  (p_data_fim + INTERVAL '1 day')
    AND (p_usuario_id IS NULL OR criada_por = p_usuario_id);
$function$;

CREATE OR REPLACE FUNCTION public.get_relatorio_pagamentos(p_data_inicio date, p_data_fim date, p_usuario_id uuid DEFAULT NULL)
 RETURNS TABLE(forma_pagamento text, total numeric, percentual numeric)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  WITH totais AS (
    SELECT
      COALESCE(forma_pagamento, 'outros') AS forma,
      SUM(valor_total) AS total
    FROM public.comandas
    WHERE estabelecimento_id = get_user_estabelecimento_id()
      AND status = 'fechada'
      AND closed_at >= p_data_inicio::timestamptz
      AND closed_at <  (p_data_fim + INTERVAL '1 day')
      AND (p_usuario_id IS NULL OR criada_por = p_usuario_id)
    GROUP BY forma_pagamento
  ),
  grand_total AS (SELECT COALESCE(SUM(total), 0) AS gt FROM totais)
  SELECT
    t.forma,
    t.total,
    CASE WHEN gt.gt > 0 THEN ROUND((t.total / gt.gt * 100)::numeric, 1) ELSE 0 END
  FROM totais t, grand_total gt
  ORDER BY t.total DESC;
$function$;

CREATE OR REPLACE FUNCTION public.get_relatorio_produtos(p_data_inicio date, p_data_fim date, p_usuario_id uuid DEFAULT NULL)
 RETURNS TABLE(nome_produto text, quantidade_total bigint, total_faturado numeric)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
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
    AND (p_usuario_id IS NULL OR c.criada_por = p_usuario_id)
  GROUP BY ci.nome_produto
  ORDER BY SUM(ci.quantidade) DESC
  LIMIT 10;
$function$;

CREATE OR REPLACE FUNCTION public.get_relatorio_atendentes(p_data_inicio date, p_data_fim date, p_usuario_id uuid DEFAULT NULL)
 RETURNS TABLE(nome text, qtd_comandas bigint, total_vendido numeric, ticket_medio numeric)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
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
    AND (p_usuario_id IS NULL OR c.criada_por = p_usuario_id)
  GROUP BY u.nome
  ORDER BY SUM(c.valor_total) DESC;
$function$;