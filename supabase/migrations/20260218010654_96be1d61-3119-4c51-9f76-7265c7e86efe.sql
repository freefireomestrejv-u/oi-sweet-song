-- ══════════════════════════════════════════════════════════════════════════════
-- MÓDULO DE PRODUÇÕES DE PREPAROS
-- ══════════════════════════════════════════════════════════════════════════════

-- 1. Adicionar estoque_atual ao preparo
ALTER TABLE public.preparos
  ADD COLUMN IF NOT EXISTS estoque_atual numeric NOT NULL DEFAULT 0;

-- 2. Tabela de produções (execuções reais de preparo)
CREATE TABLE IF NOT EXISTS public.producoes_preparo (
  id                      uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  preparo_id              uuid NOT NULL REFERENCES public.preparos(id) ON DELETE CASCADE,
  estabelecimento_id      uuid NOT NULL REFERENCES public.estabelecimentos(id),
  quantidade_produzida    numeric NOT NULL CHECK (quantidade_produzida > 0),
  custo_total_producao    numeric NOT NULL DEFAULT 0,
  custo_unitario_producao numeric NOT NULL DEFAULT 0,
  usuario_id              uuid REFERENCES public.usuarios(id),
  criado_em               timestamp with time zone NOT NULL DEFAULT now()
);

ALTER TABLE public.producoes_preparo ENABLE ROW LEVEL SECURITY;

CREATE POLICY "admin_select_producoes_preparo" ON public.producoes_preparo
  FOR SELECT USING (belongs_to_estabelecimento(estabelecimento_id) AND is_admin());

CREATE POLICY "admin_insert_producoes_preparo" ON public.producoes_preparo
  FOR INSERT WITH CHECK (belongs_to_estabelecimento(estabelecimento_id) AND is_admin());

CREATE POLICY "admin_delete_producoes_preparo" ON public.producoes_preparo
  FOR DELETE USING (belongs_to_estabelecimento(estabelecimento_id) AND is_admin());

-- 3. Tabela de movimentações de estoque de preparos
CREATE TABLE IF NOT EXISTS public.movimentacoes_preparo (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  preparo_id  uuid NOT NULL REFERENCES public.preparos(id) ON DELETE CASCADE,
  tipo        text NOT NULL CHECK (tipo IN ('entrada', 'saida_venda', 'ajuste')),
  quantidade  numeric NOT NULL,
  referencia  text,  -- ex: "Comanda #5", "Produção manual"
  criado_em   timestamp with time zone NOT NULL DEFAULT now()
);

ALTER TABLE public.movimentacoes_preparo ENABLE ROW LEVEL SECURITY;

-- Usar established_id via join para RLS
CREATE POLICY "admin_select_movimentacoes_preparo" ON public.movimentacoes_preparo
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.preparos p
      WHERE p.id = movimentacoes_preparo.preparo_id
        AND belongs_to_estabelecimento(p.estabelecimento_id)
        AND is_admin()
    )
  );

CREATE POLICY "admin_insert_movimentacoes_preparo" ON public.movimentacoes_preparo
  FOR INSERT WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.preparos p
      WHERE p.id = movimentacoes_preparo.preparo_id
        AND belongs_to_estabelecimento(p.estabelecimento_id)
        AND is_admin()
    )
  );

-- 4. Função atômica: Executar produção
-- Valida estoque de insumos, debita insumos, credita preparo, registra movimentações
CREATE OR REPLACE FUNCTION public.executar_producao_preparo(
  p_preparo_id       uuid,
  p_quantidade       numeric,  -- quantidade desejada a produzir
  p_usuario_id       uuid DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_preparo          preparos%ROWTYPE;
  v_fator            numeric;
  v_custo_total      numeric := 0;
  v_custo_unit       numeric;
  v_item             RECORD;
  v_estoque_disp     numeric;
  v_qtd_necessaria   numeric;
BEGIN
  -- Buscar preparo
  SELECT * INTO v_preparo FROM preparos WHERE id = p_preparo_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Preparo não encontrado';
  END IF;

  IF p_quantidade <= 0 THEN
    RAISE EXCEPTION 'Quantidade deve ser maior que zero';
  END IF;

  -- Fator de produção (relativo ao rendimento base)
  v_fator := p_quantidade / v_preparo.rendimento_total;

  -- ── FASE 1: Validação de estoque de insumos ──────────────────────────────
  FOR v_item IN
    SELECT pi.insumo_id, pi.quantidade_usada, i.nome, i.estoque_atual, i.controla_estoque
    FROM preparo_itens pi
    JOIN insumos i ON i.id = pi.insumo_id
    WHERE pi.preparo_id = p_preparo_id AND i.controla_estoque = true
  LOOP
    v_qtd_necessaria := v_item.quantidade_usada * v_fator;
    v_estoque_disp   := COALESCE(v_item.estoque_atual, 0);
    IF v_estoque_disp < v_qtd_necessaria THEN
      RAISE EXCEPTION 'Insumo insuficiente: "%" — disponível: %, necessário: %',
        v_item.nome,
        ROUND(v_estoque_disp::numeric, 3),
        ROUND(v_qtd_necessaria::numeric, 3);
    END IF;
  END LOOP;

  -- ── FASE 2: Debitar insumos e calcular custo ─────────────────────────────
  FOR v_item IN
    SELECT pi.insumo_id, pi.quantidade_usada, i.custo_unitario_atual, i.controla_estoque
    FROM preparo_itens pi
    JOIN insumos i ON i.id = pi.insumo_id
    WHERE pi.preparo_id = p_preparo_id
  LOOP
    v_qtd_necessaria := v_item.quantidade_usada * v_fator;
    v_custo_total    := v_custo_total + v_item.custo_unitario_atual * v_qtd_necessaria;

    IF v_item.controla_estoque THEN
      UPDATE insumos
      SET estoque_atual = estoque_atual - v_qtd_necessaria, updated_at = now()
      WHERE id = v_item.insumo_id;
    END IF;
  END LOOP;

  -- ── FASE 3: Calcular custo unitário ──────────────────────────────────────
  v_custo_unit := CASE WHEN p_quantidade > 0 THEN v_custo_total / p_quantidade ELSE 0 END;

  -- ── FASE 4: Atualizar estoque e custo do preparo ─────────────────────────
  -- Custo unitário calculado via média ponderada entre estoque atual e nova produção
  UPDATE preparos
  SET
    estoque_atual = estoque_atual + p_quantidade,
    custo_unitario_calculado = CASE
      WHEN (estoque_atual + p_quantidade) > 0
      THEN (custo_unitario_calculado * estoque_atual + v_custo_total) / (estoque_atual + p_quantidade)
      ELSE v_custo_unit
    END,
    custo_total_calculado = v_custo_total
  WHERE id = p_preparo_id;

  -- ── FASE 5: Registrar produção ────────────────────────────────────────────
  INSERT INTO producoes_preparo (preparo_id, estabelecimento_id, quantidade_produzida,
    custo_total_producao, custo_unitario_producao, usuario_id)
  VALUES (p_preparo_id, v_preparo.estabelecimento_id, p_quantidade,
    v_custo_total, v_custo_unit, p_usuario_id);

  -- ── FASE 6: Registrar movimentação do preparo ─────────────────────────────
  INSERT INTO movimentacoes_preparo (preparo_id, tipo, quantidade, referencia)
  VALUES (p_preparo_id, 'entrada', p_quantidade, 'Produção: ' || p_quantidade || ' ' || v_preparo.unidade_medida);

  RETURN jsonb_build_object(
    'sucesso', true,
    'quantidade_produzida', p_quantidade,
    'custo_total', v_custo_total,
    'custo_unitario', v_custo_unit
  );
END;
$$;

-- 5. Atualizar trigger de fechamento de comanda para debitar preparo
-- (substituir debitar_insumos_comanda para também tratar product_preparos)

CREATE OR REPLACE FUNCTION public.debitar_insumos_comanda()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  item              RECORD;
  ingrediente       RECORD;
  prep_vinculo      RECORD;
  estoque_disp      numeric;
  qtd_prep_total    numeric;
BEGIN
  IF NEW.status = 'fechada' AND OLD.status != 'fechada' THEN

    -- ── VALIDAÇÃO: insumos diretos ────────────────────────────────────────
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

      -- ── VALIDAÇÃO: preparos vinculados ────────────────────────────────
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

    -- ── DÉBITO: insumos diretos ───────────────────────────────────────────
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

      -- ── DÉBITO: preparos vinculados ───────────────────────────────────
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
$$;

-- 6. Garantir que o trigger existe
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger WHERE tgname = 'trg_debitar_insumos_comanda'
  ) THEN
    CREATE TRIGGER trg_debitar_insumos_comanda
      AFTER UPDATE ON public.comandas
      FOR EACH ROW EXECUTE FUNCTION public.debitar_insumos_comanda();
  END IF;
END;
$$;

-- Garantir que o trigger de estoque de produtos também existe
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger WHERE tgname = 'trg_debitar_estoque_comanda'
  ) THEN
    CREATE TRIGGER trg_debitar_estoque_comanda
      AFTER UPDATE ON public.comandas
      FOR EACH ROW EXECUTE FUNCTION public.debitar_estoque_comanda();
  END IF;
END;
$$;