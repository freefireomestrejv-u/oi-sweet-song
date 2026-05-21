
CREATE OR REPLACE FUNCTION public.get_relatorio_pagamentos(p_data_inicio text, p_data_fim text, p_usuario_id uuid DEFAULT NULL::uuid)
 RETURNS TABLE(forma_pagamento text, total numeric, percentual numeric)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_estab_id uuid;
  v_inicio timestamptz;
  v_fim timestamptz;
BEGIN
  v_estab_id := get_user_estabelecimento_id();
  v_inicio := (p_data_inicio || ' 00:00:00')::timestamptz;
  v_fim := (p_data_fim || ' 23:59:59')::timestamptz;

  RETURN QUERY
    WITH pag_combined AS (
      SELECT p.metodo AS fp, p.valor
      FROM pagamentos p
      JOIN comandas c ON c.id = p.comanda_id
      WHERE p.estabelecimento_id = v_estab_id
        AND p.criado_em BETWEEN v_inicio AND v_fim
        AND (p_usuario_id IS NULL OR p.registrado_por = p_usuario_id)
      UNION ALL
      SELECT vr.forma_pagamento AS fp, vr.valor_total AS valor
      FROM vendas_rapidas vr
      WHERE vr.estabelecimento_id = v_estab_id
        AND vr.created_at BETWEEN v_inicio AND v_fim
        AND (p_usuario_id IS NULL OR vr.registrado_por = p_usuario_id)
    ),
    grand AS (
      SELECT COALESCE(SUM(valor), 0) AS grand_total FROM pag_combined
    )
    SELECT
      pc.fp AS forma_pagamento,
      SUM(pc.valor)::numeric AS total,
      CASE WHEN g.grand_total > 0
        THEN (SUM(pc.valor) * 100 / g.grand_total)::numeric
        ELSE 0::numeric
      END AS percentual
    FROM pag_combined pc
    CROSS JOIN grand g
    GROUP BY pc.fp, g.grand_total
    ORDER BY total DESC;
END;
$function$;
