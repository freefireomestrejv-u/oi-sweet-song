
DROP FUNCTION IF EXISTS public.get_relatorio_caixa(date, date);

CREATE FUNCTION public.get_relatorio_caixa(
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
  valor_contado_dinheiro numeric,
  nome_aberto_por        text,
  nome_fechado_por       text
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
    cx.valor_contado_dinheiro,
    ua.nome AS nome_aberto_por,
    uf.nome AS nome_fechado_por
  FROM public.caixas cx
  LEFT JOIN public.usuarios ua ON ua.id = cx.aberto_por
  LEFT JOIN public.usuarios uf ON uf.id = cx.fechado_por
  WHERE cx.estabelecimento_id = get_user_estabelecimento_id()
    AND cx.status = 'fechado'
    AND cx.fechado_em >= p_data_inicio::timestamptz
    AND cx.fechado_em <  (p_data_fim + INTERVAL '1 day')
  ORDER BY cx.fechado_em DESC;
$$;
