
CREATE OR REPLACE FUNCTION public.get_projecao_por_estoque()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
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
  v_config jsonb;
  v_tipo_imposto text;
  v_perc_imposto numeric;
  v_val_das numeric;
  v_imposto_estimado numeric := 0;
  v_gastos_fixos numeric := 0;
  v_gastos_variaveis numeric := 0;
BEGIN
  v_estab_id := public.get_user_estabelecimento_id();
  IF v_estab_id IS NULL THEN
    RETURN jsonb_build_object('erro', 'Usuário sem estabelecimento');
  END IF;

  -- ── PRODUTOS COM FICHA TÉCNICA (insumos diretos ou preparos) ──────────────
  FOR v_produto IN
    SELECT DISTINCT
      p.id,
      p.nome,
      p.preco_venda,
      p.preco_custo,
      'ficha_tecnica' AS tipo_projecao
    FROM public.produtos p
    WHERE p.estabelecimento_id = v_estab_id
      AND p.ativo = true
      AND (
        EXISTS (SELECT 1 FROM public.produto_insumos pi WHERE pi.produto_id = p.id)
        OR EXISTS (SELECT 1 FROM public.produto_preparos pp WHERE pp.produto_id = p.id)
      )
    ORDER BY p.nome
  LOOP
    v_cap_produto := NULL;
    v_insumo_limitante := NULL;

    -- Verificar capacidade por insumos diretos
    FOR v_insumo IN
      SELECT
        pi.quantidade_usada,
        i.nome AS insumo_nome,
        i.estoque_atual,
        i.controla_estoque
      FROM public.produto_insumos pi
      JOIN public.insumos i ON i.id = pi.insumo_id
      WHERE pi.produto_id = v_produto.id
        AND i.controla_estoque = true
        AND pi.quantidade_usada > 0
    LOOP
      v_cap_insumo := FLOOR(COALESCE(v_insumo.estoque_atual, 0) / v_insumo.quantidade_usada);
      IF v_cap_produto IS NULL OR v_cap_insumo < v_cap_produto THEN
        v_cap_produto := v_cap_insumo;
        v_insumo_limitante := v_insumo.insumo_nome;
      END IF;
    END LOOP;

    -- Verificar capacidade por preparos vinculados
    FOR v_preparo IN
      SELECT
        pp.quantidade_usada,
        pr.nome AS preparo_nome,
        pr.estoque_atual
      FROM public.produto_preparos pp
      JOIN public.preparos pr ON pr.id = pp.preparo_id
      WHERE pp.produto_id = v_produto.id
        AND pp.quantidade_usada > 0
    LOOP
      v_cap_insumo := FLOOR(COALESCE(v_preparo.estoque_atual, 0) / v_preparo.quantidade_usada);
      IF v_cap_produto IS NULL OR v_cap_insumo < v_cap_produto THEN
        v_cap_produto := v_cap_insumo;
        v_insumo_limitante := v_preparo.preparo_nome || ' (preparo)';
      END IF;
    END LOOP;

    IF v_cap_produto IS NULL THEN
      CONTINUE;
    END IF;

    DECLARE
      v_fat_potencial numeric;
      v_custo_total_prod numeric;
      v_lucro_bruto_prod numeric;
    BEGIN
      v_fat_potencial := v_cap_produto * v_produto.preco_venda;
      v_custo_total_prod := v_cap_produto * v_produto.preco_custo;
      v_lucro_bruto_prod := v_fat_potencial - v_custo_total_prod;

      v_total_faturamento := v_total_faturamento + v_fat_potencial;
      v_total_custo := v_total_custo + v_custo_total_prod;
      v_total_lucro_bruto := v_total_lucro_bruto + v_lucro_bruto_prod;

      v_produto_entry := jsonb_build_object(
        'produto_id', v_produto.id,
        'nome', v_produto.nome,
        'preco_venda', v_produto.preco_venda,
        'preco_custo', v_produto.preco_custo,
        'quantidade_max', v_cap_produto,
        'insumo_limitante', v_insumo_limitante,
        'faturamento_potencial', v_fat_potencial,
        'custo_total', v_custo_total_prod,
        'lucro_bruto', v_lucro_bruto_prod,
        'tipo', 'ficha_tecnica'
      );
      v_produtos_result := v_produtos_result || jsonb_build_array(v_produto_entry);
    END;
  END LOOP;

  -- ── PRODUTOS COM PREÇO FIXO E CONTROLE DE ESTOQUE ────────────────────────
  -- Produtos modo_custo != 'insumos' (fixo/manual) que controlam estoque
  -- e que NÃO têm ficha técnica (para não duplicar)
  FOR v_produto IN
    SELECT
      p.id,
      p.nome,
      p.preco_venda,
      p.preco_custo,
      COALESCE(e.quantidade_atual, 0) AS estoque_atual
    FROM public.produtos p
    LEFT JOIN public.estoque e ON e.produto_id = p.id
    WHERE p.estabelecimento_id = v_estab_id
      AND p.ativo = true
      AND p.controla_estoque = true
      AND NOT EXISTS (SELECT 1 FROM public.produto_insumos pi WHERE pi.produto_id = p.id)
      AND NOT EXISTS (SELECT 1 FROM public.produto_preparos pp WHERE pp.produto_id = p.id)
      AND COALESCE(e.quantidade_atual, 0) > 0
    ORDER BY p.nome
  LOOP
    DECLARE
      v_qtd numeric;
      v_fat_potencial numeric;
      v_custo_total_prod numeric;
      v_lucro_bruto_prod numeric;
    BEGIN
      v_qtd := FLOOR(v_produto.estoque_atual);
      v_fat_potencial := v_qtd * v_produto.preco_venda;
      v_custo_total_prod := v_qtd * v_produto.preco_custo;
      v_lucro_bruto_prod := v_fat_potencial - v_custo_total_prod;

      v_total_faturamento := v_total_faturamento + v_fat_potencial;
      v_total_custo := v_total_custo + v_custo_total_prod;
      v_total_lucro_bruto := v_total_lucro_bruto + v_lucro_bruto_prod;

      v_produto_entry := jsonb_build_object(
        'produto_id', v_produto.id,
        'nome', v_produto.nome,
        'preco_venda', v_produto.preco_venda,
        'preco_custo', v_produto.preco_custo,
        'quantidade_max', v_qtd,
        'insumo_limitante', NULL,
        'faturamento_potencial', v_fat_potencial,
        'custo_total', v_custo_total_prod,
        'lucro_bruto', v_lucro_bruto_prod,
        'tipo', 'estoque_fixo'
      );
      v_produtos_result := v_produtos_result || jsonb_build_array(v_produto_entry);
    END;
  END LOOP;

  -- Buscar config de imposto
  SELECT tipo_imposto, percentual_imposto, valor_das
  INTO v_tipo_imposto, v_perc_imposto, v_val_das
  FROM public.configuracoes_financeiras
  WHERE estabelecimento_id = v_estab_id
  LIMIT 1;

  -- Calcular imposto estimado
  IF v_tipo_imposto = 'percentual' THEN
    v_imposto_estimado := v_total_faturamento * COALESCE(v_perc_imposto, 0) / 100;
  ELSIF v_tipo_imposto = 'fixo' THEN
    v_imposto_estimado := COALESCE(v_val_das, 0);
  END IF;

  -- Gastos fixos ativos
  SELECT COALESCE(SUM(valor), 0) INTO v_gastos_fixos
  FROM public.gastos_fixos
  WHERE estabelecimento_id = v_estab_id AND ativo = true;

  -- Gastos variáveis do mês atual
  SELECT COALESCE(SUM(valor), 0) INTO v_gastos_variaveis
  FROM public.gastos_variaveis
  WHERE estabelecimento_id = v_estab_id;

  RETURN jsonb_build_object(
    'produtos', v_produtos_result,
    'totais', jsonb_build_object(
      'faturamento_total', v_total_faturamento,
      'custo_total', v_total_custo,
      'lucro_bruto', v_total_lucro_bruto,
      'imposto_estimado', v_imposto_estimado,
      'gastos_fixos', v_gastos_fixos,
      'gastos_variaveis', v_gastos_variaveis,
      'lucro_liquido', v_total_lucro_bruto - v_imposto_estimado - v_gastos_fixos - v_gastos_variaveis
    ),
    'config_imposto', jsonb_build_object(
      'tipo', v_tipo_imposto,
      'percentual', v_perc_imposto,
      'valor_das', v_val_das
    )
  );
END;
$function$
