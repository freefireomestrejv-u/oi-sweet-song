
-- ============================================================
-- Migration: Partial payments → immediate caixa + sub-comandas
-- ============================================================

-- 1. Add parent_comanda_id to track sub-comandas (payment receipts)
ALTER TABLE public.comandas 
  ADD COLUMN IF NOT EXISTS parent_comanda_id uuid REFERENCES public.comandas(id) ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS idx_comandas_parent_id 
  ON public.comandas(parent_comanda_id) WHERE parent_comanda_id IS NOT NULL;

-- 2. Drop atualizar_totais_caixa trigger (caixa now updated directly in RPC)
DROP TRIGGER IF EXISTS trg_atualizar_totais_caixa ON public.comandas;

-- 3. Modify debitar_estoque_comanda to skip sub-comandas
CREATE OR REPLACE FUNCTION public.debitar_estoque_comanda()
  RETURNS trigger
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path TO 'public'
AS $function$
DECLARE
  item RECORD;
  estoque_disponivel integer;
BEGIN
  -- Sub-comandas are payment receipts; never debit stock from them
  IF NEW.parent_comanda_id IS NOT NULL THEN
    RETURN NEW;
  END IF;

  IF NEW.status = 'fechada' AND OLD.status != 'fechada' THEN
    FOR item IN
      SELECT ci.produto_id, ci.quantidade, ci.nome_produto, p.controla_estoque, e.quantidade_atual
      FROM comanda_itens ci
      JOIN produtos p ON p.id = ci.produto_id
      LEFT JOIN estoque e ON e.produto_id = ci.produto_id
      WHERE ci.comanda_id = NEW.id AND p.controla_estoque = true
    LOOP
      estoque_disponivel := COALESCE(item.quantidade_atual, 0);
      IF estoque_disponivel < item.quantidade THEN
        RAISE EXCEPTION 'Estoque insuficiente para "%". Disponível: %, necessário: %',
          item.nome_produto, estoque_disponivel, item.quantidade;
      END IF;
    END LOOP;

    FOR item IN
      SELECT ci.produto_id, ci.quantidade, u.id as usuario_id
      FROM comanda_itens ci
      JOIN produtos p ON p.id = ci.produto_id
      LEFT JOIN usuarios u ON u.id = NEW.criada_por
      WHERE ci.comanda_id = NEW.id AND p.controla_estoque = true
    LOOP
      INSERT INTO movimentacoes_estoque (produto_id, tipo, quantidade, usuario_id, observacao)
      VALUES (item.produto_id, 'venda', item.quantidade, item.usuario_id,
              'Venda via comanda #' || NEW.numero);
    END LOOP;
  END IF;

  RETURN NEW;
END;
$function$;

-- 4. Modify debitar_insumos_comanda to skip sub-comandas
CREATE OR REPLACE FUNCTION public.debitar_insumos_comanda()
  RETURNS trigger
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path TO 'public'
AS $function$
DECLARE
  item              RECORD;
  ingrediente       RECORD;
  prep_vinculo      RECORD;
  estoque_disp      numeric;
  qtd_prep_total    numeric;
BEGIN
  -- Sub-comandas are payment receipts; never debit from them
  IF NEW.parent_comanda_id IS NOT NULL THEN
    RETURN NEW;
  END IF;

  IF NEW.status = 'fechada' AND OLD.status != 'fechada' THEN
    FOR item IN
      SELECT ci.produto_id, ci.quantidade
      FROM comanda_itens ci
      WHERE ci.comanda_id = NEW.id
    LOOP
      FOR ingrediente IN
        SELECT pi.insumo_id, pi.quantidade_usada, i.nome, i.estoque_atual, i.controla_estoque
        FROM produto_insumos pi
        JOIN insumos i ON i.id = pi.insumo_id
        WHERE pi.produto_id = item.produto_id AND i.controla_estoque = true
      LOOP
        estoque_disp := COALESCE(ingrediente.estoque_atual, 0);
        IF estoque_disp < (ingrediente.quantidade_usada * item.quantidade) THEN
          RAISE EXCEPTION 'Insumo insuficiente: "%" — disponível: %, necessário: %',
            ingrediente.nome, estoque_disp, (ingrediente.quantidade_usada * item.quantidade);
        END IF;
      END LOOP;

      FOR prep_vinculo IN
        SELECT pp.preparo_id, pp.quantidade_usada, p.nome, p.estoque_atual, p.unidade_medida
        FROM produto_preparos pp
        JOIN preparos p ON p.id = pp.preparo_id
        WHERE pp.produto_id = item.produto_id
      LOOP
        qtd_prep_total := prep_vinculo.quantidade_usada * item.quantidade;
        estoque_disp   := COALESCE(prep_vinculo.estoque_atual, 0);
        IF estoque_disp < qtd_prep_total THEN
          RAISE EXCEPTION 'Estoque de preparo insuficiente: "%" — disponível: %, necessário: %',
            prep_vinculo.nome,
            ROUND(estoque_disp::numeric, 3),
            ROUND(qtd_prep_total::numeric, 3);
        END IF;
      END LOOP;
    END LOOP;

    FOR item IN
      SELECT ci.produto_id, ci.quantidade
      FROM comanda_itens ci
      WHERE ci.comanda_id = NEW.id
    LOOP
      FOR ingrediente IN
        SELECT pi.insumo_id, pi.quantidade_usada, i.controla_estoque
        FROM produto_insumos pi
        JOIN insumos i ON i.id = pi.insumo_id
        WHERE pi.produto_id = item.produto_id AND i.controla_estoque = true
      LOOP
        UPDATE insumos
        SET estoque_atual = estoque_atual - (ingrediente.quantidade_usada * item.quantidade),
            updated_at = now()
        WHERE id = ingrediente.insumo_id;
      END LOOP;

      FOR prep_vinculo IN
        SELECT pp.preparo_id, pp.quantidade_usada, p.unidade_medida
        FROM produto_preparos pp
        JOIN preparos p ON p.id = pp.preparo_id
        WHERE pp.produto_id = item.produto_id
      LOOP
        qtd_prep_total := prep_vinculo.quantidade_usada * item.quantidade;
        UPDATE preparos
        SET estoque_atual = estoque_atual - qtd_prep_total
        WHERE id = prep_vinculo.preparo_id;

        INSERT INTO movimentacoes_preparo (preparo_id, tipo, quantidade, referencia)
        VALUES (
          prep_vinculo.preparo_id,
          'saida_venda',
          qtd_prep_total,
          'Venda via comanda #' || NEW.numero
        );
      END LOOP;
    END LOOP;
  END IF;
  RETURN NEW;
END;
$function$;

-- 5. Rewrite registrar_pagamento_comanda with sub-comanda creation + immediate caixa update
CREATE OR REPLACE FUNCTION public.registrar_pagamento_comanda(
  p_comanda_id uuid,
  p_valor numeric,
  p_metodo text,
  p_registrado_por uuid,
  p_estabelecimento_id uuid,
  p_itens jsonb DEFAULT NULL::jsonb,
  p_caixa_id uuid DEFAULT NULL::uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_pagamento_id uuid;
  v_valor_pago_atual numeric;
  v_valor_total numeric;
  v_novo_valor_pago numeric;
  v_valor_restante numeric;
  v_novo_status text;
  v_item jsonb;
  v_parent_numero integer;
  v_parent_nome text;
  v_parent_criada_por uuid;
  v_sub_id uuid := NULL;
  v_has_prior_payments boolean;
BEGIN
  -- Fetch current comanda state
  SELECT valor_total, valor_pago, numero, nome_cliente, criada_por
  INTO v_valor_total, v_valor_pago_atual, v_parent_numero, v_parent_nome, v_parent_criada_por
  FROM public.comandas
  WHERE id = p_comanda_id AND estabelecimento_id = p_estabelecimento_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Comanda não encontrada';
  END IF;

  v_novo_valor_pago := v_valor_pago_atual + p_valor;
  v_valor_restante := v_valor_total - v_novo_valor_pago;

  IF p_valor <= 0 THEN
    RAISE EXCEPTION 'Valor deve ser maior que zero';
  END IF;

  IF v_valor_restante < -0.01 THEN
    RAISE EXCEPTION 'Valor informado (R$ %) excede o restante (R$ %)', 
      ROUND(p_valor::numeric, 2), 
      ROUND((v_valor_total - v_valor_pago_atual)::numeric, 2);
  END IF;

  IF v_valor_restante <= 0.01 THEN
    v_novo_status := 'quitado';
  ELSE
    v_novo_status := 'parcial';
  END IF;

  -- Check if there were prior payments on this comanda
  v_has_prior_payments := v_valor_pago_atual > 0;

  -- Insert payment record
  INSERT INTO public.pagamentos (comanda_id, estabelecimento_id, valor, metodo, registrado_por)
  VALUES (p_comanda_id, p_estabelecimento_id, p_valor, p_metodo, p_registrado_por)
  RETURNING id INTO v_pagamento_id;

  -- Insert pagamento_itens if provided
  IF p_itens IS NOT NULL AND jsonb_array_length(p_itens) > 0 THEN
    FOR v_item IN SELECT * FROM jsonb_array_elements(p_itens)
    LOOP
      INSERT INTO public.pagamento_itens (pagamento_id, comanda_item_id, quantidade, valor_unitario, subtotal)
      VALUES (
        v_pagamento_id,
        (v_item->>'comanda_item_id')::uuid,
        (v_item->>'quantidade')::integer,
        (v_item->>'valor_unitario')::numeric,
        (v_item->>'subtotal')::numeric
      );

      UPDATE public.comanda_itens
      SET quantidade_ja_paga = quantidade_ja_paga + (v_item->>'quantidade')::integer
      WHERE id = (v_item->>'comanda_item_id')::uuid;
    END LOOP;
  END IF;

  -- Update parent comanda
  UPDATE public.comandas
  SET 
    valor_pago = v_novo_valor_pago,
    status_pagamento = v_novo_status,
    caixa_id = COALESCE(p_caixa_id, caixa_id),
    forma_pagamento = p_metodo,
    status = CASE WHEN v_novo_status = 'quitado' THEN 'fechada' ELSE status END,
    closed_at = CASE WHEN v_novo_status = 'quitado' THEN now() ELSE closed_at END,
    em_edicao_por = CASE WHEN v_novo_status = 'quitado' THEN NULL ELSE em_edicao_por END,
    em_edicao_em = CASE WHEN v_novo_status = 'quitado' THEN NULL ELSE em_edicao_em END
  WHERE id = p_comanda_id;

  -- ── Create sub-comanda (payment receipt) ──────────────────────────────────
  -- Create sub-comanda for EVERY partial payment, and also for the final payment 
  -- IF there were prior partial payments (so the full split history is preserved).
  -- Skip ONLY for single full payment (first payment that fully pays the comanda).
  IF v_has_prior_payments OR v_novo_status = 'parcial' THEN
    INSERT INTO public.comandas (
      estabelecimento_id, criada_por, numero, nome_cliente,
      valor_total, valor_pago, status, status_pagamento, status_producao,
      forma_pagamento, caixa_id, closed_at, parent_comanda_id
    ) VALUES (
      p_estabelecimento_id, p_registrado_por, v_parent_numero, v_parent_nome,
      p_valor, p_valor, 'fechada', 'quitado', 'entregue',
      p_metodo, p_caixa_id, now(), p_comanda_id
    )
    RETURNING id INTO v_sub_id;

    -- Copy items to sub-comanda for item-based splits
    IF p_itens IS NOT NULL AND jsonb_array_length(p_itens) > 0 THEN
      FOR v_item IN SELECT * FROM jsonb_array_elements(p_itens)
      LOOP
        INSERT INTO public.comanda_itens (
          comanda_id, produto_id, nome_produto, preco_unitario,
          quantidade, subtotal, modo, observacao_item
        )
        SELECT
          v_sub_id, ci.produto_id, ci.nome_produto, ci.preco_unitario,
          (v_item->>'quantidade')::integer,
          ci.preco_unitario * (v_item->>'quantidade')::integer,
          ci.modo, ci.observacao_item
        FROM comanda_itens ci
        WHERE ci.id = (v_item->>'comanda_item_id')::uuid;
      END LOOP;
    END IF;
  END IF;

  -- ── Update caixa totals IMMEDIATELY ───────────────────────────────────────
  IF p_caixa_id IS NOT NULL THEN
    UPDATE public.caixas
    SET
      total_dinheiro = total_dinheiro + CASE WHEN p_metodo = 'dinheiro' THEN p_valor ELSE 0 END,
      total_credito  = total_credito  + CASE WHEN p_metodo = 'credito'  THEN p_valor ELSE 0 END,
      total_debito   = total_debito   + CASE WHEN p_metodo = 'debito'   THEN p_valor ELSE 0 END,
      total_pix      = total_pix      + CASE WHEN p_metodo = 'pix'      THEN p_valor ELSE 0 END,
      total_geral    = total_geral    + p_valor
    WHERE id = p_caixa_id;
  END IF;

  RETURN jsonb_build_object(
    'pagamento_id', v_pagamento_id,
    'valor_pago', v_novo_valor_pago,
    'valor_restante', GREATEST(0, v_valor_restante),
    'status_pagamento', v_novo_status,
    'fechada', v_novo_status = 'quitado',
    'sub_comanda_id', v_sub_id
  );
END;
$function$;

-- 6. Update report functions to exclude sub-comandas (parent_comanda_id IS NULL)

-- 6a. get_relatorio_resumo (text overload with p_usuario_id)
CREATE OR REPLACE FUNCTION public.get_relatorio_resumo(p_data_inicio text, p_data_fim text, p_usuario_id uuid DEFAULT NULL::uuid)
 RETURNS TABLE(total_faturado numeric, qtd_comandas bigint, ticket_medio numeric)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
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

  SELECT COALESCE(SUM(c.valor_total), 0), COUNT(*)
  INTO v_total_comandas, v_qtd_comandas
  FROM comandas c
  WHERE c.estabelecimento_id = v_estab_id
    AND c.status = 'fechada'
    AND c.parent_comanda_id IS NULL
    AND c.closed_at BETWEEN v_inicio AND v_fim
    AND (p_usuario_id IS NULL OR c.criada_por = p_usuario_id);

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
$function$;

-- 6b. get_relatorio_resumo (date overloads)
CREATE OR REPLACE FUNCTION public.get_relatorio_resumo(p_data_inicio date, p_data_fim date)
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
    AND parent_comanda_id IS NULL
    AND closed_at >= p_data_inicio::timestamptz
    AND closed_at <  (p_data_fim + INTERVAL '1 day');
$function$;

CREATE OR REPLACE FUNCTION public.get_relatorio_resumo(p_data_inicio date, p_data_fim date, p_usuario_id uuid DEFAULT NULL::uuid)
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
    AND parent_comanda_id IS NULL
    AND closed_at >= p_data_inicio::timestamptz
    AND closed_at <  (p_data_fim + INTERVAL '1 day')
    AND (p_usuario_id IS NULL OR criada_por = p_usuario_id);
$function$;

-- 6c. get_relatorio_produtos (all overloads)
CREATE OR REPLACE FUNCTION public.get_relatorio_produtos(p_data_inicio text, p_data_fim text, p_usuario_id uuid DEFAULT NULL::uuid)
 RETURNS TABLE(nome_produto text, quantidade_total bigint, total_faturado numeric)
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
    SELECT
      combined.nome_produto,
      SUM(combined.quantidade)::bigint AS quantidade_total,
      SUM(combined.subtotal)::numeric AS total_faturado
    FROM (
      SELECT ci.nome_produto, ci.quantidade::bigint AS quantidade, ci.subtotal
      FROM comanda_itens ci
      JOIN comandas c ON c.id = ci.comanda_id
      WHERE c.estabelecimento_id = v_estab_id
        AND c.status = 'fechada'
        AND c.parent_comanda_id IS NULL
        AND c.closed_at BETWEEN v_inicio AND v_fim
        AND (p_usuario_id IS NULL OR c.criada_por = p_usuario_id)
      UNION ALL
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
$function$;

CREATE OR REPLACE FUNCTION public.get_relatorio_produtos(p_data_inicio date, p_data_fim date)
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
    AND c.parent_comanda_id IS NULL
    AND c.closed_at >= p_data_inicio::timestamptz
    AND c.closed_at <  (p_data_fim + INTERVAL '1 day')
  GROUP BY ci.nome_produto
  ORDER BY SUM(ci.quantidade) DESC
  LIMIT 10;
$function$;

CREATE OR REPLACE FUNCTION public.get_relatorio_produtos(p_data_inicio date, p_data_fim date, p_usuario_id uuid DEFAULT NULL::uuid)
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
    AND c.parent_comanda_id IS NULL
    AND c.closed_at >= p_data_inicio::timestamptz
    AND c.closed_at <  (p_data_fim + INTERVAL '1 day')
    AND (p_usuario_id IS NULL OR c.criada_por = p_usuario_id)
  GROUP BY ci.nome_produto
  ORDER BY SUM(ci.quantidade) DESC
  LIMIT 10;
$function$;

-- 6d. get_relatorio_atendentes (all overloads)
CREATE OR REPLACE FUNCTION public.get_relatorio_atendentes(p_data_inicio text, p_data_fim text, p_usuario_id uuid DEFAULT NULL::uuid)
 RETURNS TABLE(nome text, qtd_comandas bigint, total_vendido numeric, ticket_medio numeric)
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
    SELECT
      u.nome,
      SUM(combined.qtd)::bigint AS qtd_comandas,
      SUM(combined.valor)::numeric AS total_vendido,
      CASE WHEN SUM(combined.qtd) > 0
        THEN (SUM(combined.valor) / SUM(combined.qtd))::numeric
        ELSE 0::numeric
      END AS ticket_medio
    FROM (
      SELECT c.criada_por AS usuario_id, 1::bigint AS qtd, c.valor_total AS valor
      FROM comandas c
      WHERE c.estabelecimento_id = v_estab_id
        AND c.status = 'fechada'
        AND c.parent_comanda_id IS NULL
        AND c.closed_at BETWEEN v_inicio AND v_fim
        AND (p_usuario_id IS NULL OR c.criada_por = p_usuario_id)
      UNION ALL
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
$function$;

CREATE OR REPLACE FUNCTION public.get_relatorio_atendentes(p_data_inicio date, p_data_fim date)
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
    AND c.parent_comanda_id IS NULL
    AND c.closed_at >= p_data_inicio::timestamptz
    AND c.closed_at <  (p_data_fim + INTERVAL '1 day')
  GROUP BY u.nome
  ORDER BY SUM(c.valor_total) DESC;
$function$;

CREATE OR REPLACE FUNCTION public.get_relatorio_atendentes(p_data_inicio date, p_data_fim date, p_usuario_id uuid DEFAULT NULL::uuid)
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
    AND c.parent_comanda_id IS NULL
    AND c.closed_at >= p_data_inicio::timestamptz
    AND c.closed_at <  (p_data_fim + INTERVAL '1 day')
    AND (p_usuario_id IS NULL OR c.criada_por = p_usuario_id)
  GROUP BY u.nome
  ORDER BY SUM(c.valor_total) DESC;
$function$;

-- 6e. get_relatorio_pagamentos (date overloads - legacy, query from comandas)
CREATE OR REPLACE FUNCTION public.get_relatorio_pagamentos(p_data_inicio date, p_data_fim date)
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
      AND parent_comanda_id IS NULL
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
$function$;

CREATE OR REPLACE FUNCTION public.get_relatorio_pagamentos(p_data_inicio date, p_data_fim date, p_usuario_id uuid DEFAULT NULL::uuid)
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
      AND parent_comanda_id IS NULL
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
