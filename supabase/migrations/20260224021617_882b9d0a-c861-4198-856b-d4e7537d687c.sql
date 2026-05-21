
-- ═══════════════════════════════════════════════════════════════════
-- Atualizar RPCs de relatórios para incluir vendas_rapidas
-- ═══════════════════════════════════════════════════════════════════

-- 1. get_relatorio_resumo: somar faturamento de vendas_rapidas
CREATE OR REPLACE FUNCTION public.get_relatorio_resumo(
  p_data_inicio text,
  p_data_fim text,
  p_usuario_id uuid DEFAULT NULL
)
RETURNS TABLE(total_faturado numeric, qtd_comandas bigint, ticket_medio numeric)
LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_estab_id uuid;
  v_inicio timestamptz;
  v_fim timestamptz;
  v_total_comandas numeric := 0;
  v_qtd_comandas bigint := 0;
  v_total_vendas numeric := 0;
  v_qtd_vendas bigint := 0;
BEGIN
  v_estab_id := get_user_estabelecimento_id();
  v_inicio := (p_data_inicio || ' 00:00:00')::timestamptz;
  v_fim := (p_data_fim || ' 23:59:59')::timestamptz;

  -- Comandas
  SELECT COALESCE(SUM(c.valor_total), 0), COUNT(*)
  INTO v_total_comandas, v_qtd_comandas
  FROM comandas c
  WHERE c.estabelecimento_id = v_estab_id
    AND c.status = 'fechada'
    AND c.closed_at BETWEEN v_inicio AND v_fim
    AND (p_usuario_id IS NULL OR c.criada_por = p_usuario_id);

  -- Vendas rápidas
  SELECT COALESCE(SUM(vr.valor_total), 0), COUNT(*)
  INTO v_total_vendas, v_qtd_vendas
  FROM vendas_rapidas vr
  WHERE vr.estabelecimento_id = v_estab_id
    AND vr.created_at BETWEEN v_inicio AND v_fim
    AND (p_usuario_id IS NULL OR vr.registrado_por = p_usuario_id);

  RETURN QUERY SELECT
    (v_total_comandas + v_total_vendas)::numeric AS total_faturado,
    (v_qtd_comandas + v_qtd_vendas) AS qtd_comandas,
    CASE WHEN (v_qtd_comandas + v_qtd_vendas) > 0
      THEN ((v_total_comandas + v_total_vendas) / (v_qtd_comandas + v_qtd_vendas))::numeric
      ELSE 0::numeric
    END AS ticket_medio;
END;
$$;

-- 2. get_relatorio_pagamentos: incluir vendas_rapidas por forma_pagamento
CREATE OR REPLACE FUNCTION public.get_relatorio_pagamentos(
  p_data_inicio text,
  p_data_fim text,
  p_usuario_id uuid DEFAULT NULL
)
RETURNS TABLE(forma_pagamento text, total numeric, percentual numeric)
LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_estab_id uuid;
  v_inicio timestamptz;
  v_fim timestamptz;
  v_grand_total numeric;
BEGIN
  v_estab_id := get_user_estabelecimento_id();
  v_inicio := (p_data_inicio || ' 00:00:00')::timestamptz;
  v_fim := (p_data_fim || ' 23:59:59')::timestamptz;

  -- Combinar pagamentos de comandas e vendas rápidas
  CREATE TEMP TABLE _pag_combined ON COMMIT DROP AS
    -- Pagamentos de comandas
    SELECT p.metodo AS fp, p.valor
    FROM pagamentos p
    JOIN comandas c ON c.id = p.comanda_id
    WHERE p.estabelecimento_id = v_estab_id
      AND p.criado_em BETWEEN v_inicio AND v_fim
      AND (p_usuario_id IS NULL OR p.registrado_por = p_usuario_id)
    UNION ALL
    -- Vendas rápidas
    SELECT vr.forma_pagamento AS fp, vr.valor_total AS valor
    FROM vendas_rapidas vr
    WHERE vr.estabelecimento_id = v_estab_id
      AND vr.created_at BETWEEN v_inicio AND v_fim
      AND (p_usuario_id IS NULL OR vr.registrado_por = p_usuario_id);

  SELECT COALESCE(SUM(valor), 0) INTO v_grand_total FROM _pag_combined;

  RETURN QUERY
    SELECT
      fp AS forma_pagamento,
      SUM(valor)::numeric AS total,
      CASE WHEN v_grand_total > 0
        THEN (SUM(valor) * 100 / v_grand_total)::numeric
        ELSE 0::numeric
      END AS percentual
    FROM _pag_combined
    GROUP BY fp
    ORDER BY total DESC;
END;
$$;

-- 3. get_relatorio_produtos: incluir vendas_rapidas itens
CREATE OR REPLACE FUNCTION public.get_relatorio_produtos(
  p_data_inicio text,
  p_data_fim text,
  p_usuario_id uuid DEFAULT NULL
)
RETURNS TABLE(nome_produto text, quantidade_total bigint, total_faturado numeric)
LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_estab_id uuid;
  v_inicio timestamptz;
  v_fim timestamptz;
BEGIN
  v_estab_id := get_user_estabelecimento_id();
  v_inicio := (p_data_inicio || ' 00:00:00')::timestamptz;
  v_fim := (p_data_fim || ' 23:59:59')::timestamptz;

  RETURN QUERY
    SELECT
      combined.nome_produto,
      SUM(combined.quantidade)::bigint AS quantidade_total,
      SUM(combined.subtotal)::numeric AS total_faturado
    FROM (
      -- Itens de comandas fechadas
      SELECT ci.nome_produto, ci.quantidade::bigint AS quantidade, ci.subtotal
      FROM comanda_itens ci
      JOIN comandas c ON c.id = ci.comanda_id
      WHERE c.estabelecimento_id = v_estab_id
        AND c.status = 'fechada'
        AND c.closed_at BETWEEN v_inicio AND v_fim
        AND (p_usuario_id IS NULL OR c.criada_por = p_usuario_id)
      UNION ALL
      -- Itens de vendas rápidas
      SELECT vri.nome_produto, vri.quantidade::bigint AS quantidade, vri.subtotal
      FROM venda_rapida_itens vri
      JOIN vendas_rapidas vr ON vr.id = vri.venda_rapida_id
      WHERE vr.estabelecimento_id = v_estab_id
        AND vr.created_at BETWEEN v_inicio AND v_fim
        AND (p_usuario_id IS NULL OR vr.registrado_por = p_usuario_id)
    ) combined
    GROUP BY combined.nome_produto
    ORDER BY total_faturado DESC;
END;
$$;

-- 4. get_relatorio_atendentes: incluir vendas rápidas no total do atendente
CREATE OR REPLACE FUNCTION public.get_relatorio_atendentes(
  p_data_inicio text,
  p_data_fim text,
  p_usuario_id uuid DEFAULT NULL
)
RETURNS TABLE(nome text, qtd_comandas bigint, total_vendido numeric, ticket_medio numeric)
LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_estab_id uuid;
  v_inicio timestamptz;
  v_fim timestamptz;
BEGIN
  v_estab_id := get_user_estabelecimento_id();
  v_inicio := (p_data_inicio || ' 00:00:00')::timestamptz;
  v_fim := (p_data_fim || ' 23:59:59')::timestamptz;

  RETURN QUERY
    SELECT
      u.nome,
      SUM(combined.qtd)::bigint AS qtd_comandas,
      SUM(combined.valor)::numeric AS total_vendido,
      CASE WHEN SUM(combined.qtd) > 0
        THEN (SUM(combined.valor) / SUM(combined.qtd))::numeric
        ELSE 0::numeric
      END AS ticket_medio
    FROM (
      -- Comandas
      SELECT c.criada_por AS usuario_id, 1::bigint AS qtd, c.valor_total AS valor
      FROM comandas c
      WHERE c.estabelecimento_id = v_estab_id
        AND c.status = 'fechada'
        AND c.closed_at BETWEEN v_inicio AND v_fim
        AND (p_usuario_id IS NULL OR c.criada_por = p_usuario_id)
      UNION ALL
      -- Vendas rápidas
      SELECT vr.registrado_por AS usuario_id, 1::bigint AS qtd, vr.valor_total AS valor
      FROM vendas_rapidas vr
      WHERE vr.estabelecimento_id = v_estab_id
        AND vr.created_at BETWEEN v_inicio AND v_fim
        AND (p_usuario_id IS NULL OR vr.registrado_por = p_usuario_id)
    ) combined
    JOIN usuarios u ON u.id = combined.usuario_id
    GROUP BY u.nome
    ORDER BY total_vendido DESC;
END;
$$;
