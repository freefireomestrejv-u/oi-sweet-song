
-- New RPC: calculate mix distribution with shared ingredient constraints
-- Uses equal distribution: finds max K such that K units of each product doesn't exceed any shared insumo
CREATE OR REPLACE FUNCTION public.get_projecao_mix_estoque()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
DECLARE
  v_estab_id uuid;
  v_max_k numeric;
  v_insumo_total_usage numeric;
  v_k_for_insumo numeric;
  v_rec RECORD;
  v_produtos_result jsonb := '[]'::jsonb;
  v_total_faturamento numeric := 0;
  v_total_custo numeric := 0;
  v_total_lucro_bruto numeric := 0;
  v_total_unidades numeric := 0;
  v_gargalo_insumo text;
  v_tipo_imposto text;
  v_perc_imposto numeric;
  v_val_das numeric;
  v_imposto_estimado numeric := 0;
BEGIN
  v_estab_id := public.get_user_estabelecimento_id();
  IF v_estab_id IS NULL THEN
    RETURN jsonb_build_object('erro', 'Usuário sem estabelecimento');
  END IF;

  -- Get all active products with ficha tecnica
  CREATE TEMP TABLE tmp_mix_produtos ON COMMIT DROP AS
    SELECT DISTINCT p.id, p.nome, p.preco_venda, p.preco_custo
    FROM public.produtos p
    WHERE p.estabelecimento_id = v_estab_id AND p.ativo = true
      AND (EXISTS (SELECT 1 FROM public.produto_insumos pi WHERE pi.produto_id = p.id)
           OR EXISTS (SELECT 1 FROM public.produto_preparos pp WHERE pp.produto_id = p.id));

  -- If no products, return early
  IF NOT EXISTS (SELECT 1 FROM tmp_mix_produtos) THEN
    RETURN jsonb_build_object(
      'produtos', '[]'::jsonb,
      'totais', jsonb_build_object('faturamento_total', 0, 'custo_total', 0, 'lucro_bruto', 0, 'imposto_estimado', 0, 'lucro_liquido', 0, 'total_unidades', 0),
      'gargalo_insumo', null
    );
  END IF;

  -- For each controlled insumo, calculate: total usage per K = sum of quantidade_usada across all products using it
  -- Then K_max for that insumo = floor(estoque / total_usage)
  -- Global K = min of all K_max values
  v_max_k := NULL;
  v_gargalo_insumo := NULL;

  -- Check insumos
  FOR v_rec IN
    SELECT i.id AS insumo_id, i.nome AS insumo_nome, i.estoque_atual,
           SUM(pi.quantidade_usada) AS total_usage
    FROM public.insumos i
    JOIN public.produto_insumos pi ON pi.insumo_id = i.id
    JOIN tmp_mix_produtos mp ON mp.id = pi.produto_id
    WHERE i.controla_estoque = true AND pi.quantidade_usada > 0
    GROUP BY i.id, i.nome, i.estoque_atual
  LOOP
    IF v_rec.total_usage > 0 THEN
      v_k_for_insumo := FLOOR(COALESCE(v_rec.estoque_atual, 0) / v_rec.total_usage);
    ELSE
      v_k_for_insumo := 999999;
    END IF;

    IF v_max_k IS NULL OR v_k_for_insumo < v_max_k THEN
      v_max_k := v_k_for_insumo;
      v_gargalo_insumo := v_rec.insumo_nome;
    END IF;
  END LOOP;

  -- Check preparos
  FOR v_rec IN
    SELECT pr.id AS preparo_id, pr.nome AS preparo_nome, pr.estoque_atual,
           SUM(pp.quantidade_usada) AS total_usage
    FROM public.preparos pr
    JOIN public.produto_preparos pp ON pp.preparo_id = pr.id
    JOIN tmp_mix_produtos mp ON mp.id = pp.produto_id
    WHERE pp.quantidade_usada > 0
    GROUP BY pr.id, pr.nome, pr.estoque_atual
  LOOP
    IF v_rec.total_usage > 0 THEN
      v_k_for_insumo := FLOOR(COALESCE(v_rec.estoque_atual, 0) / v_rec.total_usage);
    ELSE
      v_k_for_insumo := 999999;
    END IF;

    IF v_max_k IS NULL OR v_k_for_insumo < v_max_k THEN
      v_max_k := v_k_for_insumo;
      v_gargalo_insumo := v_rec.preparo_nome || ' (preparo)';
    END IF;
  END LOOP;

  IF v_max_k IS NULL OR v_max_k < 0 THEN
    v_max_k := 0;
  END IF;

  -- Build product results with K units each
  FOR v_rec IN SELECT * FROM tmp_mix_produtos ORDER BY nome
  LOOP
    DECLARE
      v_fat numeric; v_cst numeric; v_lb numeric;
    BEGIN
      v_fat := v_max_k * v_rec.preco_venda;
      v_cst := v_max_k * v_rec.preco_custo;
      v_lb := v_fat - v_cst;
      v_total_faturamento := v_total_faturamento + v_fat;
      v_total_custo := v_total_custo + v_cst;
      v_total_lucro_bruto := v_total_lucro_bruto + v_lb;
      v_total_unidades := v_total_unidades + v_max_k;

      v_produtos_result := v_produtos_result || jsonb_build_array(
        jsonb_build_object(
          'produto_id', v_rec.id,
          'nome', v_rec.nome,
          'preco_venda', v_rec.preco_venda,
          'preco_custo', v_rec.preco_custo,
          'quantidade_mix', v_max_k,
          'faturamento', v_fat,
          'custo', v_cst,
          'lucro_bruto', v_lb
        )
      );
    END;
  END LOOP;

  -- Imposto
  SELECT tipo_imposto, percentual_imposto, valor_das
  INTO v_tipo_imposto, v_perc_imposto, v_val_das
  FROM public.configuracoes_financeiras
  WHERE estabelecimento_id = v_estab_id LIMIT 1;

  IF v_tipo_imposto = 'percentual' THEN
    v_imposto_estimado := v_total_faturamento * COALESCE(v_perc_imposto, 0) / 100;
  ELSIF v_tipo_imposto = 'fixo' THEN
    v_imposto_estimado := COALESCE(v_val_das, 0);
  END IF;

  RETURN jsonb_build_object(
    'produtos', v_produtos_result,
    'totais', jsonb_build_object(
      'faturamento_total', v_total_faturamento,
      'custo_total', v_total_custo,
      'lucro_bruto', v_total_lucro_bruto,
      'imposto_estimado', v_imposto_estimado,
      'lucro_liquido', v_total_lucro_bruto - v_imposto_estimado,
      'total_unidades', v_total_unidades
    ),
    'gargalo_insumo', v_gargalo_insumo
  );
END;
$$;
