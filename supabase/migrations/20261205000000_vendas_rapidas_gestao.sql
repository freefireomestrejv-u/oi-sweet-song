-- Gestão de vendas rápidas: editar e excluir com ajuste de caixa + auditoria.
-- Sem essas funções o app não consegue alterar vendas já registradas:
--   * não existia policy de UPDATE em vendas_rapidas;
--   * o trigger de caixa só somava no INSERT, nunca subtraía.

-- ─────────────────────────────────────────────────────────────────────────────
-- Excluir venda rápida
-- ─────────────────────────────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.excluir_venda_rapida(
  p_venda_id uuid,
  p_usuario_id uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v public.vendas_rapidas;
  v_itens jsonb;
BEGIN
  SELECT * INTO v FROM public.vendas_rapidas WHERE id = p_venda_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Venda rápida não encontrada';
  END IF;

  IF NOT (public.is_admin() AND public.belongs_to_estabelecimento(v.estabelecimento_id)) THEN
    RAISE EXCEPTION 'Sem permissão para excluir esta venda';
  END IF;

  SELECT COALESCE(jsonb_agg(to_jsonb(i)), '[]'::jsonb)
    INTO v_itens
    FROM public.venda_rapida_itens i
   WHERE i.venda_rapida_id = v.id;

  IF v.caixa_id IS NOT NULL THEN
    UPDATE public.caixas SET
      total_dinheiro = total_dinheiro - CASE WHEN v.forma_pagamento = 'dinheiro' THEN v.valor_total ELSE 0 END,
      total_credito  = total_credito  - CASE WHEN v.forma_pagamento = 'credito'  THEN v.valor_total ELSE 0 END,
      total_debito   = total_debito   - CASE WHEN v.forma_pagamento = 'debito'   THEN v.valor_total ELSE 0 END,
      total_pix      = total_pix      - CASE WHEN v.forma_pagamento = 'pix'      THEN v.valor_total ELSE 0 END,
      total_geral    = total_geral    - v.valor_total
    WHERE id = v.caixa_id;
  END IF;

  INSERT INTO public.alteracoes (
    estabelecimento_id, usuario_id, tipo_acao, entidade_tipo, entidade_id, descricao, dados_anteriores
  ) VALUES (
    v.estabelecimento_id,
    p_usuario_id,
    'excluir_venda_rapida',
    'venda_rapida',
    v.id,
    'Venda rápida de ' || to_char(v.valor_total, 'FM999999990.00') || ' (' || v.forma_pagamento || ') excluída',
    jsonb_build_object('venda', to_jsonb(v), 'itens', v_itens)
  );

  DELETE FROM public.vendas_rapidas WHERE id = v.id;

  RETURN jsonb_build_object('ok', true);
END;
$$;

-- ─────────────────────────────────────────────────────────────────────────────
-- Editar venda rápida (forma de pagamento, observações e itens)
-- ─────────────────────────────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.editar_venda_rapida(
  p_venda_id uuid,
  p_usuario_id uuid,
  p_forma_pagamento text,
  p_observacoes text,
  p_itens jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v public.vendas_rapidas;
  v_itens_antigos jsonb;
  v_total_antigo numeric;
  v_total_novo numeric;
BEGIN
  SELECT * INTO v FROM public.vendas_rapidas WHERE id = p_venda_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Venda rápida não encontrada';
  END IF;

  IF NOT (public.is_admin() AND public.belongs_to_estabelecimento(v.estabelecimento_id)) THEN
    RAISE EXCEPTION 'Sem permissão para editar esta venda';
  END IF;

  IF p_itens IS NULL OR jsonb_array_length(p_itens) = 0 THEN
    RAISE EXCEPTION 'A venda precisa ter ao menos um item';
  END IF;

  SELECT COALESCE(jsonb_agg(to_jsonb(i)), '[]'::jsonb)
    INTO v_itens_antigos
    FROM public.venda_rapida_itens i
   WHERE i.venda_rapida_id = v.id;

  v_total_antigo := v.valor_total;

  SELECT COALESCE(SUM(GREATEST((e->>'quantidade')::int, 1) * (e->>'preco_unitario')::numeric), 0)
    INTO v_total_novo
    FROM jsonb_array_elements(p_itens) e;

  IF v.caixa_id IS NOT NULL THEN
    UPDATE public.caixas SET
      total_dinheiro = total_dinheiro - CASE WHEN v.forma_pagamento = 'dinheiro' THEN v_total_antigo ELSE 0 END + CASE WHEN p_forma_pagamento = 'dinheiro' THEN v_total_novo ELSE 0 END,
      total_credito  = total_credito  - CASE WHEN v.forma_pagamento = 'credito'  THEN v_total_antigo ELSE 0 END + CASE WHEN p_forma_pagamento = 'credito'  THEN v_total_novo ELSE 0 END,
      total_debito   = total_debito   - CASE WHEN v.forma_pagamento = 'debito'   THEN v_total_antigo ELSE 0 END + CASE WHEN p_forma_pagamento = 'debito'   THEN v_total_novo ELSE 0 END,
      total_pix      = total_pix      - CASE WHEN v.forma_pagamento = 'pix'      THEN v_total_antigo ELSE 0 END + CASE WHEN p_forma_pagamento = 'pix'      THEN v_total_novo ELSE 0 END,
      total_geral    = total_geral - v_total_antigo + v_total_novo
    WHERE id = v.caixa_id;
  END IF;

  DELETE FROM public.venda_rapida_itens WHERE venda_rapida_id = v.id;

  INSERT INTO public.venda_rapida_itens (venda_rapida_id, produto_id, nome_produto, quantidade, preco_unitario, subtotal)
  SELECT v.id,
         (e->>'produto_id')::uuid,
         e->>'nome_produto',
         GREATEST((e->>'quantidade')::int, 1),
         (e->>'preco_unitario')::numeric,
         GREATEST((e->>'quantidade')::int, 1) * (e->>'preco_unitario')::numeric
  FROM jsonb_array_elements(p_itens) e;

  UPDATE public.vendas_rapidas
     SET forma_pagamento = p_forma_pagamento,
         observacoes = p_observacoes,
         valor_total = v_total_novo
   WHERE id = v.id;

  INSERT INTO public.alteracoes (
    estabelecimento_id, usuario_id, tipo_acao, entidade_tipo, entidade_id, descricao, dados_anteriores, dados_novos
  ) VALUES (
    v.estabelecimento_id,
    p_usuario_id,
    'editar_venda_rapida',
    'venda_rapida',
    v.id,
    'Venda rápida editada',
    jsonb_build_object('venda', to_jsonb(v), 'itens', v_itens_antigos),
    jsonb_build_object('forma_pagamento', p_forma_pagamento, 'observacoes', p_observacoes, 'valor_total', v_total_novo, 'itens', p_itens)
  );

  RETURN jsonb_build_object('ok', true, 'valor_total', v_total_novo);
END;
$$;

GRANT EXECUTE ON FUNCTION public.excluir_venda_rapida(uuid, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.editar_venda_rapida(uuid, uuid, text, text, jsonb) TO authenticated;
