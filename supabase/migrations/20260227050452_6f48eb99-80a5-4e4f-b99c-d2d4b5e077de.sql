
CREATE OR REPLACE FUNCTION public.fechar_comanda(
  p_comanda_id uuid,
  p_forma_pagamento text,
  p_registrado_por uuid,
  p_estabelecimento_id uuid,
  p_caixa_id uuid DEFAULT NULL,
  p_desconto_manual numeric DEFAULT 0
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_comanda RECORD;
  v_total_itens numeric;
  v_total_com_desconto numeric;
  v_valor_pago_atual numeric;
  v_valor_restante numeric;
  v_pagamento_id uuid;
  v_sub_id uuid;
  v_next_numero integer;
  v_has_prior_payments boolean;
BEGIN
  -- 1. Lock and fetch comanda
  SELECT * INTO v_comanda
  FROM public.comandas
  WHERE id = p_comanda_id AND estabelecimento_id = p_estabelecimento_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Comanda não encontrada';
  END IF;

  IF v_comanda.status != 'aberta' THEN
    RAISE EXCEPTION 'Comanda já está fechada';
  END IF;

  -- 2. Calculate totals
  SELECT COALESCE(SUM(preco_unitario * quantidade), 0)
  INTO v_total_itens
  FROM public.comanda_itens
  WHERE comanda_id = p_comanda_id;

  v_total_com_desconto := GREATEST(0, v_total_itens - p_desconto_manual);
  v_valor_pago_atual := COALESCE(v_comanda.valor_pago, 0);
  v_valor_restante := GREATEST(0, v_total_com_desconto - v_valor_pago_atual);
  v_has_prior_payments := v_valor_pago_atual > 0;

  -- 3. Apply discount if any
  IF p_desconto_manual > 0 THEN
    UPDATE public.comandas
    SET desconto_manual = p_desconto_manual, valor_total = v_total_com_desconto
    WHERE id = p_comanda_id;
  END IF;

  -- 4. Register payment (if there's remaining value)
  IF v_valor_restante > 0 THEN
    INSERT INTO public.pagamentos (comanda_id, estabelecimento_id, valor, metodo, registrado_por)
    VALUES (p_comanda_id, p_estabelecimento_id, v_valor_restante, p_forma_pagamento, p_registrado_por)
    RETURNING id INTO v_pagamento_id;

    -- Create sub-comanda receipt if there were prior payments
    IF v_has_prior_payments THEN
      SELECT COALESCE(MAX(numero), 0) + 1 INTO v_next_numero
      FROM public.comandas WHERE estabelecimento_id = p_estabelecimento_id;

      INSERT INTO public.comandas (
        estabelecimento_id, criada_por, numero, nome_cliente,
        valor_total, valor_pago, status, status_pagamento, status_producao,
        forma_pagamento, caixa_id, closed_at, parent_comanda_id
      ) VALUES (
        p_estabelecimento_id, p_registrado_por, v_next_numero,
        COALESCE(v_comanda.nome_cliente, '') || ' (parcial)',
        v_valor_restante, v_valor_restante, 'fechada', 'quitado', 'concluido',
        p_forma_pagamento, p_caixa_id, now(), p_comanda_id
      )
      RETURNING id INTO v_sub_id;

      -- Copy remaining unpaid items
      INSERT INTO public.comanda_itens (
        comanda_id, produto_id, nome_produto, preco_unitario,
        quantidade, subtotal, modo, observacao_item
      )
      SELECT v_sub_id, ci.produto_id, ci.nome_produto, ci.preco_unitario,
        (ci.quantidade - ci.quantidade_ja_paga),
        ci.preco_unitario * (ci.quantidade - ci.quantidade_ja_paga),
        ci.modo, ci.observacao_item
      FROM comanda_itens ci
      WHERE ci.comanda_id = p_comanda_id
        AND (ci.quantidade - ci.quantidade_ja_paga) > 0;
    END IF;
  END IF;

  -- 5. Close comanda (this triggers stock deduction via debitar_insumos_comanda + debitar_estoque_comanda triggers)
  UPDATE public.comandas
  SET
    status = 'fechada',
    status_pagamento = 'quitado',
    valor_pago = v_total_com_desconto,
    forma_pagamento = p_forma_pagamento,
    caixa_id = COALESCE(p_caixa_id, caixa_id),
    closed_at = now(),
    em_edicao_por = NULL,
    em_edicao_em = NULL
  WHERE id = p_comanda_id;

  -- 6. Update caixa totals (only for the remaining amount paid now)
  IF p_caixa_id IS NOT NULL AND v_valor_restante > 0 THEN
    UPDATE public.caixas
    SET
      total_dinheiro = total_dinheiro + CASE WHEN p_forma_pagamento = 'dinheiro' THEN v_valor_restante ELSE 0 END,
      total_credito  = total_credito  + CASE WHEN p_forma_pagamento = 'credito'  THEN v_valor_restante ELSE 0 END,
      total_debito   = total_debito   + CASE WHEN p_forma_pagamento = 'debito'   THEN v_valor_restante ELSE 0 END,
      total_pix      = total_pix      + CASE WHEN p_forma_pagamento = 'pix'      THEN v_valor_restante ELSE 0 END,
      total_geral    = total_geral    + v_valor_restante
    WHERE id = p_caixa_id;
  END IF;

  RETURN jsonb_build_object(
    'sucesso', true,
    'valor_pago_agora', v_valor_restante,
    'valor_total', v_total_com_desconto,
    'pagamento_id', v_pagamento_id
  );
END;
$function$;
