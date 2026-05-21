
-- Remove estoque_fixo products from get_projecao_por_estoque
-- Only products with ficha técnica (produto_insumos or produto_preparos) should appear
DROP FUNCTION IF EXISTS public.get_projecao_por_estoque();

CREATE FUNCTION public.get_projecao_por_estoque()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_estab_id uuid;
  v_produto   RECORD;
  v_insumo    RECORD;
  v_preparo   RECORD;
  v_cap_insumo  numeric;
  v_cap_produto numeric;
  v_insumo_limitante text;
  v_produtos_result jsonb := '[]'::jsonb;
  v_produto_entry jsonb;
  v_total_faturamento numeric := 0;
  v_total_custo numeric := 0;
  v_total_lucro_bruto numeric := 0;
  v_tipo_imposto text;
  v_perc_imposto numeric;
  v_val_das numeric;
  v_imposto_estimado numeric := 0;
BEGIN
  v_estab_id := public.get_user_estabelecimento_id();
  IF v_estab_id IS NULL THEN
    RETURN jsonb_build_object('erro', 'Usuário sem estabelecimento');
  END IF;

  -- Only products with ficha técnica (insumos or preparos), excluding modo_custo = 'manual'
  FOR v_produto IN
    SELECT DISTINCT p.id, p.nome, p.preco_venda, p.preco_custo
    FROM public.produtos p
    WHERE p.estabelecimento_id = v_estab_id AND p.ativo = true
      AND p.modo_custo != 'manual'
      AND (EXISTS (SELECT 1 FROM public.produto_insumos pi WHERE pi.produto_id = p.id)
           OR EXISTS (SELECT 1 FROM public.produto_preparos pp WHERE pp.produto_id = p.id))
    ORDER BY p.nome
  LOOP
    v_cap_produto := NULL;
    v_insumo_limitante := NULL;

    FOR v_insumo IN
      SELECT pi.quantidade_usada, i.nome AS insumo_nome, i.estoque_atual
      FROM public.produto_insumos pi
      JOIN public.insumos i ON i.id = pi.insumo_id
      WHERE pi.produto_id = v_produto.id AND i.controla_estoque = true AND pi.quantidade_usada > 0
    LOOP
      v_cap_insumo := FLOOR(COALESCE(v_insumo.estoque_atual, 0) / v_insumo.quantidade_usada);
      IF v_cap_produto IS NULL OR v_cap_insumo < v_cap_produto THEN
        v_cap_produto := v_cap_insumo;
        v_insumo_limitante := v_insumo.insumo_nome;
      END IF;
    END LOOP;

    FOR v_preparo IN
      SELECT pp.quantidade_usada, pr.nome AS preparo_nome, pr.estoque_atual
      FROM public.produto_preparos pp
      JOIN public.preparos pr ON pr.id = pp.preparo_id
      WHERE pp.produto_id = v_produto.id AND pp.quantidade_usada > 0
    LOOP
      v_cap_insumo := FLOOR(COALESCE(v_preparo.estoque_atual, 0) / v_preparo.quantidade_usada);
      IF v_cap_produto IS NULL OR v_cap_insumo < v_cap_produto THEN
        v_cap_produto := v_cap_insumo;
        v_insumo_limitante := v_preparo.preparo_nome || ' (preparo)';
      END IF;
    END LOOP;

    IF v_cap_produto IS NULL THEN CONTINUE; END IF;

    DECLARE
      v_fat numeric; v_cst numeric; v_lb numeric;
    BEGIN
      v_fat := v_cap_produto * v_produto.preco_venda;
      v_cst := v_cap_produto * v_produto.preco_custo;
      v_lb := v_fat - v_cst;
      v_total_faturamento := v_total_faturamento + v_fat;
      v_total_custo := v_total_custo + v_cst;
      v_total_lucro_bruto := v_total_lucro_bruto + v_lb;
      v_produto_entry := jsonb_build_object(
        'produto_id', v_produto.id, 'nome', v_produto.nome,
        'preco_venda', v_produto.preco_venda, 'preco_custo', v_produto.preco_custo,
        'quantidade_max', v_cap_produto, 'insumo_limitante', v_insumo_limitante,
        'faturamento_potencial', v_fat, 'custo_total', v_cst, 'lucro_bruto', v_lb,
        'tipo', 'ficha_tecnica');
      v_produtos_result := v_produtos_result || jsonb_build_array(v_produto_entry);
    END;
  END LOOP;

  -- NO estoque_fixo section - only ficha técnica products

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
      'lucro_liquido', v_total_lucro_bruto - v_imposto_estimado
    ),
    'config_imposto', jsonb_build_object(
      'tipo', v_tipo_imposto,
      'percentual', v_perc_imposto,
      'valor_das', v_val_das
    )
  );
END;
$$;

-- Also update mix function to exclude manual cost products
DROP FUNCTION IF EXISTS public.get_projecao_mix_estoque();

CREATE FUNCTION public.get_projecao_mix_estoque()
RETURNS jsonb
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_estab_id uuid;
  v_max_k numeric;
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
  v_product_ids uuid[];
BEGIN
  v_estab_id := public.get_user_estabelecimento_id();
  IF v_estab_id IS NULL THEN
    RETURN jsonb_build_object('erro', 'Usuário sem estabelecimento');
  END IF;

  -- Only products with ficha técnica, excluding modo_custo = 'manual'
  SELECT array_agg(DISTINCT p.id)
  INTO v_product_ids
  FROM public.produtos p
  WHERE p.estabelecimento_id = v_estab_id AND p.ativo = true
    AND p.modo_custo != 'manual'
    AND (EXISTS (SELECT 1 FROM public.produto_insumos pi WHERE pi.produto_id = p.id)
         OR EXISTS (SELECT 1 FROM public.produto_preparos pp WHERE pp.produto_id = p.id));

  IF v_product_ids IS NULL OR array_length(v_product_ids, 1) IS NULL THEN
    RETURN jsonb_build_object(
      'produtos', '[]'::jsonb,
      'totais', jsonb_build_object('faturamento_total', 0, 'custo_total', 0, 'lucro_bruto', 0, 'imposto_estimado', 0, 'lucro_liquido', 0, 'total_unidades', 0),
      'gargalo_insumo', null
    );
  END IF;

  v_max_k := NULL;
  v_gargalo_insumo := NULL;

  -- Check insumos
  FOR v_rec IN
    SELECT i.nome AS insumo_nome, i.estoque_atual,
           SUM(pi.quantidade_usada) AS total_usage
    FROM public.insumos i
    JOIN public.produto_insumos pi ON pi.insumo_id = i.id
    WHERE pi.produto_id = ANY(v_product_ids) AND i.controla_estoque = true AND pi.quantidade_usada > 0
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
    SELECT pr.nome AS preparo_nome, pr.estoque_atual,
           SUM(pp.quantidade_usada) AS total_usage
    FROM public.preparos pr
    JOIN public.produto_preparos pp ON pp.preparo_id = pr.id
    WHERE pp.produto_id = ANY(v_product_ids) AND pp.quantidade_usada > 0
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

  IF v_max_k IS NULL OR v_max_k < 0 THEN v_max_k := 0; END IF;

  -- Build product results
  FOR v_rec IN
    SELECT p.id, p.nome, p.preco_venda, p.preco_custo
    FROM public.produtos p
    WHERE p.id = ANY(v_product_ids)
    ORDER BY p.nome
  LOOP
    DECLARE v_fat numeric; v_cst numeric; v_lb numeric;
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
          'produto_id', v_rec.id, 'nome', v_rec.nome,
          'preco_venda', v_rec.preco_venda, 'preco_custo', v_rec.preco_custo,
          'quantidade_mix', v_max_k, 'faturamento', v_fat,
          'custo', v_cst, 'lucro_bruto', v_lb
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
