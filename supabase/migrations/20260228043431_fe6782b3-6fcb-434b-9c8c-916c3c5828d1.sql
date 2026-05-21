
-- ══════════════════════════════════════════════════════════════════════
-- Tabela de auditoria de alterações reversíveis
-- ══════════════════════════════════════════════════════════════════════
CREATE TABLE public.alteracoes (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  estabelecimento_id UUID NOT NULL REFERENCES public.estabelecimentos(id),
  usuario_id UUID NOT NULL REFERENCES public.usuarios(id),
  tipo_acao TEXT NOT NULL, -- fechar_comanda, excluir_comanda, alterar_pagamento, adicionar_gasto, etc.
  entidade_tipo TEXT NOT NULL, -- comanda, gasto_fixo, gasto_variavel, etc.
  entidade_id UUID NOT NULL,
  descricao TEXT NOT NULL,
  dados_anteriores JSONB DEFAULT '{}'::jsonb,
  dados_novos JSONB DEFAULT '{}'::jsonb,
  desfeito BOOLEAN NOT NULL DEFAULT false,
  desfeito_em TIMESTAMPTZ,
  desfeito_por UUID REFERENCES public.usuarios(id),
  criado_em TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.alteracoes ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Usuários veem alteracoes do próprio estabelecimento"
  ON public.alteracoes FOR SELECT
  USING (belongs_to_estabelecimento(estabelecimento_id));

CREATE POLICY "Usuários inserem alteracoes do próprio estabelecimento"
  ON public.alteracoes FOR INSERT
  WITH CHECK (belongs_to_estabelecimento(estabelecimento_id));

CREATE POLICY "Usuários atualizam alteracoes do próprio estabelecimento"
  ON public.alteracoes FOR UPDATE
  USING (belongs_to_estabelecimento(estabelecimento_id));

CREATE INDEX idx_alteracoes_estab ON public.alteracoes(estabelecimento_id, criado_em DESC);

-- ══════════════════════════════════════════════════════════════════════
-- RPC: Desfazer fechamento de comanda
-- Reabre a comanda, remove pagamentos, reverte caixa e estoque
-- ══════════════════════════════════════════════════════════════════════
CREATE OR REPLACE FUNCTION public.desfazer_fechamento_comanda(
  p_comanda_id UUID,
  p_usuario_id UUID,
  p_estabelecimento_id UUID
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_comanda RECORD;
  v_pag RECORD;
  v_item RECORD;
  v_mov RECORD;
BEGIN
  -- 1. Lock comanda
  SELECT * INTO v_comanda
  FROM public.comandas
  WHERE id = p_comanda_id AND estabelecimento_id = p_estabelecimento_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Comanda não encontrada';
  END IF;

  IF v_comanda.status != 'fechada' THEN
    RAISE EXCEPTION 'Comanda não está fechada';
  END IF;

  -- 2. Reverter totais do caixa para cada pagamento
  FOR v_pag IN
    SELECT * FROM public.pagamentos WHERE comanda_id = p_comanda_id
  LOOP
    IF v_pag.estabelecimento_id IS NOT NULL THEN
      UPDATE public.caixas
      SET
        total_dinheiro = total_dinheiro - CASE WHEN v_pag.metodo = 'dinheiro' THEN v_pag.valor ELSE 0 END,
        total_credito  = total_credito  - CASE WHEN v_pag.metodo = 'credito'  THEN v_pag.valor ELSE 0 END,
        total_debito   = total_debito   - CASE WHEN v_pag.metodo = 'debito'   THEN v_pag.valor ELSE 0 END,
        total_pix      = total_pix      - CASE WHEN v_pag.metodo = 'pix'      THEN v_pag.valor ELSE 0 END,
        total_geral    = total_geral    - v_pag.valor
      WHERE id = v_comanda.caixa_id;
    END IF;
  END LOOP;

  -- 3. Reverter estoque de produtos (movimentações de venda)
  FOR v_item IN
    SELECT ci.produto_id, ci.quantidade
    FROM comanda_itens ci
    JOIN produtos p ON p.id = ci.produto_id
    WHERE ci.comanda_id = p_comanda_id AND p.controla_estoque = true
  LOOP
    UPDATE estoque
    SET quantidade_atual = quantidade_atual + v_item.quantidade, updated_at = now()
    WHERE produto_id = v_item.produto_id;
  END LOOP;

  -- 4. Reverter insumos consumidos
  FOR v_item IN
    SELECT ci.produto_id, ci.quantidade
    FROM comanda_itens ci
    WHERE ci.comanda_id = p_comanda_id
  LOOP
    -- Insumos diretos
    UPDATE insumos i
    SET estoque_atual = i.estoque_atual + (pi.quantidade_usada * v_item.quantidade), updated_at = now()
    FROM produto_insumos pi
    WHERE pi.produto_id = v_item.produto_id AND pi.insumo_id = i.id AND i.controla_estoque = true;

    -- Preparos
    UPDATE preparos pr
    SET estoque_atual = pr.estoque_atual + (pp.quantidade_usada * v_item.quantidade)
    FROM produto_preparos pp
    WHERE pp.produto_id = v_item.produto_id AND pp.preparo_id = pr.id;
  END LOOP;

  -- 5. Deletar movimentações de estoque relacionadas
  DELETE FROM movimentacoes_estoque
  WHERE observacao LIKE '%comanda #' || v_comanda.numero || '%' AND tipo = 'venda';

  -- 6. Deletar movimentações de preparo
  DELETE FROM movimentacoes_preparo
  WHERE referencia LIKE '%comanda #' || v_comanda.numero || '%' AND tipo = 'saida_venda';

  -- 7. Deletar pagamento_itens e pagamentos
  DELETE FROM pagamento_itens WHERE pagamento_id IN (SELECT id FROM pagamentos WHERE comanda_id = p_comanda_id);
  DELETE FROM pagamentos WHERE comanda_id = p_comanda_id;

  -- 8. Deletar sub-comandas (recibos parciais)
  DELETE FROM comanda_itens WHERE comanda_id IN (SELECT id FROM comandas WHERE parent_comanda_id = p_comanda_id);
  DELETE FROM comandas WHERE parent_comanda_id = p_comanda_id;

  -- 9. Reabrir comanda
  UPDATE public.comandas
  SET
    status = 'aberta',
    status_pagamento = 'pendente',
    valor_pago = 0,
    forma_pagamento = NULL,
    closed_at = NULL,
    desconto_manual = 0,
    em_edicao_por = NULL,
    em_edicao_em = NULL
  WHERE id = p_comanda_id;

  RETURN jsonb_build_object('sucesso', true);
END;
$$;

-- ══════════════════════════════════════════════════════════════════════
-- RPC: Alterar forma de pagamento de comanda fechada
-- ══════════════════════════════════════════════════════════════════════
CREATE OR REPLACE FUNCTION public.alterar_forma_pagamento_comanda(
  p_comanda_id UUID,
  p_nova_forma TEXT,
  p_estabelecimento_id UUID
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_comanda RECORD;
  v_pag RECORD;
BEGIN
  SELECT * INTO v_comanda
  FROM public.comandas
  WHERE id = p_comanda_id AND estabelecimento_id = p_estabelecimento_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Comanda não encontrada';
  END IF;

  IF v_comanda.status != 'fechada' THEN
    RAISE EXCEPTION 'Comanda não está fechada';
  END IF;

  -- Reverter e reaplicar no caixa para cada pagamento
  FOR v_pag IN
    SELECT * FROM public.pagamentos WHERE comanda_id = p_comanda_id
  LOOP
    IF v_comanda.caixa_id IS NOT NULL THEN
      -- Subtrair método antigo
      UPDATE public.caixas
      SET
        total_dinheiro = total_dinheiro - CASE WHEN v_pag.metodo = 'dinheiro' THEN v_pag.valor ELSE 0 END,
        total_credito  = total_credito  - CASE WHEN v_pag.metodo = 'credito'  THEN v_pag.valor ELSE 0 END,
        total_debito   = total_debito   - CASE WHEN v_pag.metodo = 'debito'   THEN v_pag.valor ELSE 0 END,
        total_pix      = total_pix      - CASE WHEN v_pag.metodo = 'pix'      THEN v_pag.valor ELSE 0 END
      WHERE id = v_comanda.caixa_id;

      -- Adicionar novo método
      UPDATE public.caixas
      SET
        total_dinheiro = total_dinheiro + CASE WHEN p_nova_forma = 'dinheiro' THEN v_pag.valor ELSE 0 END,
        total_credito  = total_credito  + CASE WHEN p_nova_forma = 'credito'  THEN v_pag.valor ELSE 0 END,
        total_debito   = total_debito   + CASE WHEN p_nova_forma = 'debito'   THEN v_pag.valor ELSE 0 END,
        total_pix      = total_pix      + CASE WHEN p_nova_forma = 'pix'      THEN v_pag.valor ELSE 0 END
      WHERE id = v_comanda.caixa_id;
    END IF;

    -- Atualizar metodo no pagamento
    UPDATE public.pagamentos SET metodo = p_nova_forma WHERE id = v_pag.id;
  END LOOP;

  -- Atualizar forma na comanda
  UPDATE public.comandas SET forma_pagamento = p_nova_forma WHERE id = p_comanda_id;

  -- Atualizar sub-comandas
  UPDATE public.comandas SET forma_pagamento = p_nova_forma WHERE parent_comanda_id = p_comanda_id;

  RETURN jsonb_build_object('sucesso', true);
END;
$$;

-- ══════════════════════════════════════════════════════════════════════
-- RPC: Excluir comanda (soft-delete via status, mas registra na auditoria)
-- ══════════════════════════════════════════════════════════════════════
CREATE OR REPLACE FUNCTION public.excluir_comanda(
  p_comanda_id UUID,
  p_usuario_id UUID,
  p_estabelecimento_id UUID
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_comanda RECORD;
  v_itens JSONB;
  v_pag RECORD;
BEGIN
  SELECT * INTO v_comanda
  FROM public.comandas
  WHERE id = p_comanda_id AND estabelecimento_id = p_estabelecimento_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Comanda não encontrada';
  END IF;

  -- Salvar itens para eventual restauração
  SELECT jsonb_agg(row_to_json(ci)) INTO v_itens
  FROM comanda_itens ci WHERE ci.comanda_id = p_comanda_id;

  -- Se fechada, reverter financeiro primeiro
  IF v_comanda.status = 'fechada' THEN
    PERFORM desfazer_fechamento_comanda(p_comanda_id, p_usuario_id, p_estabelecimento_id);
  END IF;

  -- Registrar alteração
  INSERT INTO public.alteracoes (estabelecimento_id, usuario_id, tipo_acao, entidade_tipo, entidade_id, descricao, dados_anteriores)
  VALUES (
    p_estabelecimento_id, p_usuario_id, 'excluir_comanda', 'comanda', p_comanda_id,
    'Comanda #' || v_comanda.numero || COALESCE(' - ' || v_comanda.nome_cliente, '') || ' excluída',
    jsonb_build_object('comanda', row_to_json(v_comanda), 'itens', COALESCE(v_itens, '[]'::jsonb))
  );

  -- Deletar itens e comanda
  DELETE FROM comanda_itens WHERE comanda_id IN (SELECT id FROM comandas WHERE parent_comanda_id = p_comanda_id);
  DELETE FROM comandas WHERE parent_comanda_id = p_comanda_id;
  DELETE FROM comanda_itens WHERE comanda_id = p_comanda_id;
  DELETE FROM comandas WHERE id = p_comanda_id;

  RETURN jsonb_build_object('sucesso', true);
END;
$$;

-- ══════════════════════════════════════════════════════════════════════
-- RPC: Restaurar comanda excluída
-- ══════════════════════════════════════════════════════════════════════
CREATE OR REPLACE FUNCTION public.restaurar_comanda(
  p_alteracao_id UUID,
  p_usuario_id UUID
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_alt RECORD;
  v_comanda_data JSONB;
  v_itens JSONB;
  v_item JSONB;
  v_comanda_id UUID;
BEGIN
  SELECT * INTO v_alt FROM public.alteracoes WHERE id = p_alteracao_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Alteração não encontrada'; END IF;
  IF v_alt.desfeito THEN RAISE EXCEPTION 'Alteração já desfeita'; END IF;

  v_comanda_data := v_alt.dados_anteriores->'comanda';
  v_itens := v_alt.dados_anteriores->'itens';
  v_comanda_id := (v_comanda_data->>'id')::UUID;

  -- Restaurar comanda como aberta
  INSERT INTO public.comandas (
    id, estabelecimento_id, criada_por, numero, numero_diario, nome_cliente, numero_mesa,
    valor_total, valor_pago, status, status_pagamento, status_producao, 
    forma_pagamento, created_at, desconto_manual, observacoes, adicionais
  ) VALUES (
    v_comanda_id,
    (v_comanda_data->>'estabelecimento_id')::UUID,
    (v_comanda_data->>'criada_por')::UUID,
    (v_comanda_data->>'numero')::INTEGER,
    COALESCE((v_comanda_data->>'numero_diario')::INTEGER, 0),
    v_comanda_data->>'nome_cliente',
    v_comanda_data->>'numero_mesa',
    COALESCE((v_comanda_data->>'valor_total')::NUMERIC, 0),
    0,
    'aberta',
    'pendente',
    COALESCE(v_comanda_data->>'status_producao', 'pendente'),
    NULL,
    COALESCE((v_comanda_data->>'created_at')::TIMESTAMPTZ, now()),
    0,
    v_comanda_data->>'observacoes',
    CASE WHEN v_comanda_data->'adicionais' IS NOT NULL THEN v_comanda_data->'adicionais' ELSE NULL END
  );

  -- Restaurar itens
  IF v_itens IS NOT NULL AND jsonb_array_length(v_itens) > 0 THEN
    FOR v_item IN SELECT * FROM jsonb_array_elements(v_itens)
    LOOP
      INSERT INTO public.comanda_itens (
        id, comanda_id, produto_id, nome_produto, preco_unitario,
        quantidade, subtotal, modo, observacao_item, quantidade_pedida,
        quantidade_enviada, status_item, percentual_desconto, preco_original
      ) VALUES (
        (v_item->>'id')::UUID,
        v_comanda_id,
        (v_item->>'produto_id')::UUID,
        v_item->>'nome_produto',
        (v_item->>'preco_unitario')::NUMERIC,
        (v_item->>'quantidade')::INTEGER,
        (v_item->>'subtotal')::NUMERIC,
        COALESCE(v_item->>'modo', 'normal'),
        v_item->>'observacao_item',
        COALESCE((v_item->>'quantidade_pedida')::INTEGER, (v_item->>'quantidade')::INTEGER),
        COALESCE((v_item->>'quantidade_enviada')::INTEGER, 0),
        COALESCE(v_item->>'status_item', 'pendente'),
        COALESCE((v_item->>'percentual_desconto')::NUMERIC, 0),
        CASE WHEN v_item->>'preco_original' IS NOT NULL THEN (v_item->>'preco_original')::NUMERIC ELSE NULL END
      );
    END LOOP;
  END IF;

  -- Marcar alteração como desfeita
  UPDATE public.alteracoes
  SET desfeito = true, desfeito_em = now(), desfeito_por = p_usuario_id
  WHERE id = p_alteracao_id;

  RETURN jsonb_build_object('sucesso', true, 'comanda_id', v_comanda_id);
END;
$$;
