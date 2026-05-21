
-- ================================================
-- SISTEMA DE FIADO
-- ================================================

-- 1. Clientes do fiado (grupos)
CREATE TABLE public.fiado_clientes (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  estabelecimento_id UUID NOT NULL REFERENCES public.estabelecimentos(id) ON DELETE CASCADE,
  nome TEXT NOT NULL,
  criado_em TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.fiado_clientes ENABLE ROW LEVEL SECURITY;

CREATE POLICY "admin_select_fiado_clientes" ON public.fiado_clientes FOR SELECT USING (belongs_to_estabelecimento(estabelecimento_id) AND is_admin());
CREATE POLICY "admin_insert_fiado_clientes" ON public.fiado_clientes FOR INSERT WITH CHECK (belongs_to_estabelecimento(estabelecimento_id) AND is_admin());
CREATE POLICY "admin_update_fiado_clientes" ON public.fiado_clientes FOR UPDATE USING (belongs_to_estabelecimento(estabelecimento_id) AND is_admin());
CREATE POLICY "atendente_select_fiado_clientes" ON public.fiado_clientes FOR SELECT USING (belongs_to_estabelecimento(estabelecimento_id) AND is_atendente());
CREATE POLICY "atendente_insert_fiado_clientes" ON public.fiado_clientes FOR INSERT WITH CHECK (belongs_to_estabelecimento(estabelecimento_id) AND is_atendente());

-- 2. Comandas vinculadas ao fiado
CREATE TABLE public.fiado_comandas (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  estabelecimento_id UUID NOT NULL REFERENCES public.estabelecimentos(id) ON DELETE CASCADE,
  cliente_id UUID NOT NULL REFERENCES public.fiado_clientes(id) ON DELETE CASCADE,
  comanda_id UUID NOT NULL REFERENCES public.comandas(id) ON DELETE CASCADE,
  valor_original NUMERIC NOT NULL,
  valor_pago NUMERIC NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'pendente',
  criado_em TIMESTAMPTZ NOT NULL DEFAULT now(),
  quitado_em TIMESTAMPTZ
);

ALTER TABLE public.fiado_comandas ENABLE ROW LEVEL SECURITY;

CREATE POLICY "admin_select_fiado_comandas" ON public.fiado_comandas FOR SELECT USING (belongs_to_estabelecimento(estabelecimento_id) AND is_admin());
CREATE POLICY "admin_insert_fiado_comandas" ON public.fiado_comandas FOR INSERT WITH CHECK (belongs_to_estabelecimento(estabelecimento_id) AND is_admin());
CREATE POLICY "admin_update_fiado_comandas" ON public.fiado_comandas FOR UPDATE USING (belongs_to_estabelecimento(estabelecimento_id) AND is_admin());
CREATE POLICY "atendente_select_fiado_comandas" ON public.fiado_comandas FOR SELECT USING (belongs_to_estabelecimento(estabelecimento_id) AND is_atendente());
CREATE POLICY "atendente_insert_fiado_comandas" ON public.fiado_comandas FOR INSERT WITH CHECK (belongs_to_estabelecimento(estabelecimento_id) AND is_atendente());
CREATE POLICY "atendente_update_fiado_comandas" ON public.fiado_comandas FOR UPDATE USING (belongs_to_estabelecimento(estabelecimento_id) AND is_atendente());

-- 3. Pagamentos do fiado
CREATE TABLE public.fiado_pagamentos (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  fiado_comanda_id UUID NOT NULL REFERENCES public.fiado_comandas(id) ON DELETE CASCADE,
  estabelecimento_id UUID NOT NULL REFERENCES public.estabelecimentos(id) ON DELETE CASCADE,
  valor NUMERIC NOT NULL,
  forma_pagamento TEXT NOT NULL,
  caixa_id UUID REFERENCES public.caixas(id),
  criado_em TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.fiado_pagamentos ENABLE ROW LEVEL SECURITY;

CREATE POLICY "admin_select_fiado_pagamentos" ON public.fiado_pagamentos FOR SELECT USING (belongs_to_estabelecimento(estabelecimento_id) AND is_admin());
CREATE POLICY "admin_insert_fiado_pagamentos" ON public.fiado_pagamentos FOR INSERT WITH CHECK (belongs_to_estabelecimento(estabelecimento_id) AND is_admin());
CREATE POLICY "atendente_select_fiado_pagamentos" ON public.fiado_pagamentos FOR SELECT USING (belongs_to_estabelecimento(estabelecimento_id) AND is_atendente());
CREATE POLICY "atendente_insert_fiado_pagamentos" ON public.fiado_pagamentos FOR INSERT WITH CHECK (belongs_to_estabelecimento(estabelecimento_id) AND is_atendente());

-- 4. Indexes
CREATE INDEX idx_fiado_clientes_estab ON public.fiado_clientes(estabelecimento_id);
CREATE INDEX idx_fiado_comandas_cliente ON public.fiado_comandas(cliente_id);
CREATE INDEX idx_fiado_comandas_comanda ON public.fiado_comandas(comanda_id);
CREATE INDEX idx_fiado_pagamentos_fiado ON public.fiado_pagamentos(fiado_comanda_id);

-- 5. RPC para pagar fiado (com atualização de caixa)
CREATE OR REPLACE FUNCTION public.pagar_fiado(
  p_fiado_comanda_id UUID,
  p_valor NUMERIC,
  p_forma_pagamento TEXT,
  p_estabelecimento_id UUID,
  p_caixa_id UUID DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_fiado RECORD;
  v_novo_valor_pago NUMERIC;
  v_novo_status TEXT;
BEGIN
  SELECT * INTO v_fiado
  FROM fiado_comandas
  WHERE id = p_fiado_comanda_id AND estabelecimento_id = p_estabelecimento_id
  FOR UPDATE;

  IF NOT FOUND THEN RAISE EXCEPTION 'Fiado não encontrado'; END IF;
  IF v_fiado.status = 'quitado' THEN RAISE EXCEPTION 'Fiado já quitado'; END IF;
  IF p_valor <= 0 THEN RAISE EXCEPTION 'Valor deve ser maior que zero'; END IF;

  v_novo_valor_pago := v_fiado.valor_pago + p_valor;

  IF v_novo_valor_pago > v_fiado.valor_original + 0.01 THEN
    RAISE EXCEPTION 'Valor excede o saldo devedor';
  END IF;

  v_novo_status := CASE
    WHEN v_novo_valor_pago >= v_fiado.valor_original - 0.01 THEN 'quitado'
    ELSE 'pendente'
  END;

  -- Registrar pagamento
  INSERT INTO fiado_pagamentos (fiado_comanda_id, estabelecimento_id, valor, forma_pagamento, caixa_id)
  VALUES (p_fiado_comanda_id, p_estabelecimento_id, p_valor, p_forma_pagamento, p_caixa_id);

  -- Atualizar fiado_comanda
  UPDATE fiado_comandas
  SET valor_pago = v_novo_valor_pago,
      status = v_novo_status,
      quitado_em = CASE WHEN v_novo_status = 'quitado' THEN now() ELSE NULL END
  WHERE id = p_fiado_comanda_id;

  -- Atualizar caixa se fornecido
  IF p_caixa_id IS NOT NULL THEN
    UPDATE caixas SET
      total_dinheiro = total_dinheiro + CASE WHEN p_forma_pagamento = 'dinheiro' THEN p_valor ELSE 0 END,
      total_credito = total_credito + CASE WHEN p_forma_pagamento = 'credito' THEN p_valor ELSE 0 END,
      total_debito = total_debito + CASE WHEN p_forma_pagamento = 'debito' THEN p_valor ELSE 0 END,
      total_pix = total_pix + CASE WHEN p_forma_pagamento = 'pix' THEN p_valor ELSE 0 END,
      total_geral = total_geral + p_valor
    WHERE id = p_caixa_id;
  END IF;

  RETURN jsonb_build_object(
    'sucesso', true,
    'valor_pago_total', v_novo_valor_pago,
    'status', v_novo_status,
    'saldo_restante', GREATEST(0, v_fiado.valor_original - v_novo_valor_pago)
  );
END;
$$;

-- 6. Adicionar fiado a todos os planos
UPDATE planos SET modulos_permitidos = array_append(modulos_permitidos, 'fiado')
WHERE NOT ('fiado' = ANY(modulos_permitidos));
