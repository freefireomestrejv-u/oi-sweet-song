
CREATE OR REPLACE FUNCTION public.registrar_pagamento_comanda(
  p_comanda_id uuid, p_valor numeric, p_metodo text, p_registrado_por uuid,
  p_estabelecimento_id uuid, p_itens jsonb DEFAULT NULL::jsonb, p_caixa_id uuid DEFAULT NULL::uuid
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
  v_next_numero integer;
  v_sub_nome text;
BEGIN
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

  v_has_prior_payments := v_valor_pago_atual > 0;

  INSERT INTO public.pagamentos (comanda_id, estabelecimento_id, valor, metodo, registrado_por)
  VALUES (p_comanda_id, p_estabelecimento_id, p_valor, p_metodo, p_registrado_por)
  RETURNING id INTO v_pagamento_id;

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

  -- Create sub-comanda receipt for split payments
  IF v_has_prior_payments OR v_novo_status = 'parcial' THEN
    SELECT COALESCE(MAX(numero), 0) + 1 INTO v_next_numero
    FROM public.comandas
    WHERE estabelecimento_id = p_estabelecimento_id;

    v_sub_nome := COALESCE(v_parent_nome, '') || ' (parcial)';

    INSERT INTO public.comandas (
      estabelecimento_id, criada_por, numero, nome_cliente,
      valor_total, valor_pago, status, status_pagamento, status_producao,
      forma_pagamento, caixa_id, closed_at, parent_comanda_id
    ) VALUES (
      p_estabelecimento_id, p_registrado_por, v_next_numero, v_sub_nome,
      p_valor, p_valor, 'fechada', 'quitado', 'concluido',
      p_metodo, p_caixa_id, now(), p_comanda_id
    )
    RETURNING id INTO v_sub_id;

    IF p_itens IS NOT NULL AND jsonb_array_length(p_itens) > 0 THEN
      -- Copy specific items from the payment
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
    ELSE
      -- Pagamento único: copy all remaining unpaid items to the sub-comanda
      INSERT INTO public.comanda_itens (
        comanda_id, produto_id, nome_produto, preco_unitario,
        quantidade, subtotal, modo, observacao_item
      )
      SELECT
        v_sub_id, ci.produto_id, ci.nome_produto, ci.preco_unitario,
        (ci.quantidade - ci.quantidade_ja_paga),
        ci.preco_unitario * (ci.quantidade - ci.quantidade_ja_paga),
        ci.modo, ci.observacao_item
      FROM comanda_itens ci
      WHERE ci.comanda_id = p_comanda_id
        AND (ci.quantidade - ci.quantidade_ja_paga) > 0;
    END IF;
  END IF;

  -- Update caixa totals immediately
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
