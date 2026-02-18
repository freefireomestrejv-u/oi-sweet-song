
-- Adicionar campos de controle de pagamento parcial na tabela comandas
ALTER TABLE public.comandas
  ADD COLUMN IF NOT EXISTS valor_pago numeric NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS status_pagamento text NOT NULL DEFAULT 'pendente';

-- Criar tabela de pagamentos
CREATE TABLE IF NOT EXISTS public.pagamentos (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  comanda_id uuid NOT NULL,
  estabelecimento_id uuid NOT NULL,
  valor numeric NOT NULL,
  metodo text NOT NULL DEFAULT 'dinheiro',
  registrado_por uuid NOT NULL,
  criado_em timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT pagamentos_comanda_fkey FOREIGN KEY (comanda_id) REFERENCES public.comandas(id) ON DELETE CASCADE,
  CONSTRAINT pagamentos_estabelecimento_fkey FOREIGN KEY (estabelecimento_id) REFERENCES public.estabelecimentos(id),
  CONSTRAINT pagamentos_usuario_fkey FOREIGN KEY (registrado_por) REFERENCES public.usuarios(id)
);

-- Criar tabela de pagamento_itens (divisão por item)
CREATE TABLE IF NOT EXISTS public.pagamento_itens (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  pagamento_id uuid NOT NULL,
  comanda_item_id uuid NOT NULL,
  quantidade integer NOT NULL DEFAULT 1,
  valor_unitario numeric NOT NULL,
  subtotal numeric NOT NULL,
  CONSTRAINT pagamento_itens_pagamento_fkey FOREIGN KEY (pagamento_id) REFERENCES public.pagamentos(id) ON DELETE CASCADE,
  CONSTRAINT pagamento_itens_comanda_item_fkey FOREIGN KEY (comanda_item_id) REFERENCES public.comanda_itens(id) ON DELETE CASCADE
);

-- Adicionar campo quantidade_ja_paga em comanda_itens para rastrear itens pagos na divisão por itens
ALTER TABLE public.comanda_itens
  ADD COLUMN IF NOT EXISTS quantidade_ja_paga integer NOT NULL DEFAULT 0;

-- Habilitar RLS nas novas tabelas
ALTER TABLE public.pagamentos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pagamento_itens ENABLE ROW LEVEL SECURITY;

-- Policies para pagamentos (admin)
CREATE POLICY "admin_select_pagamentos" ON public.pagamentos
  FOR SELECT USING (belongs_to_estabelecimento(estabelecimento_id) AND is_admin());

CREATE POLICY "admin_insert_pagamentos" ON public.pagamentos
  FOR INSERT WITH CHECK (belongs_to_estabelecimento(estabelecimento_id) AND is_admin());

CREATE POLICY "admin_update_pagamentos" ON public.pagamentos
  FOR UPDATE USING (belongs_to_estabelecimento(estabelecimento_id) AND is_admin());

-- Policies para pagamentos (atendente)
CREATE POLICY "atendente_select_pagamentos" ON public.pagamentos
  FOR SELECT USING (belongs_to_estabelecimento(estabelecimento_id) AND is_atendente());

CREATE POLICY "atendente_insert_pagamentos" ON public.pagamentos
  FOR INSERT WITH CHECK (belongs_to_estabelecimento(estabelecimento_id) AND is_atendente());

-- Policies para pagamento_itens (admin)
CREATE POLICY "admin_select_pagamento_itens" ON public.pagamento_itens
  FOR SELECT USING (EXISTS (
    SELECT 1 FROM public.pagamentos p
    WHERE p.id = pagamento_itens.pagamento_id
      AND belongs_to_estabelecimento(p.estabelecimento_id)
      AND is_admin()
  ));

CREATE POLICY "admin_insert_pagamento_itens" ON public.pagamento_itens
  FOR INSERT WITH CHECK (EXISTS (
    SELECT 1 FROM public.pagamentos p
    WHERE p.id = pagamento_itens.pagamento_id
      AND belongs_to_estabelecimento(p.estabelecimento_id)
      AND is_admin()
  ));

-- Policies para pagamento_itens (atendente)
CREATE POLICY "atendente_select_pagamento_itens" ON public.pagamento_itens
  FOR SELECT USING (EXISTS (
    SELECT 1 FROM public.pagamentos p
    WHERE p.id = pagamento_itens.pagamento_id
      AND belongs_to_estabelecimento(p.estabelecimento_id)
      AND is_atendente()
  ));

CREATE POLICY "atendente_insert_pagamento_itens" ON public.pagamento_itens
  FOR INSERT WITH CHECK (EXISTS (
    SELECT 1 FROM public.pagamentos p
    WHERE p.id = pagamento_itens.pagamento_id
      AND belongs_to_estabelecimento(p.estabelecimento_id)
      AND is_atendente()
  ));

-- Função para registrar pagamento parcial de forma atômica
CREATE OR REPLACE FUNCTION public.registrar_pagamento_comanda(
  p_comanda_id uuid,
  p_valor numeric,
  p_metodo text,
  p_registrado_por uuid,
  p_estabelecimento_id uuid,
  p_itens jsonb DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_pagamento_id uuid;
  v_valor_pago_atual numeric;
  v_valor_total numeric;
  v_novo_valor_pago numeric;
  v_valor_restante numeric;
  v_novo_status text;
  v_item jsonb;
BEGIN
  -- Buscar estado atual da comanda
  SELECT valor_total, valor_pago
  INTO v_valor_total, v_valor_pago_atual
  FROM public.comandas
  WHERE id = p_comanda_id AND estabelecimento_id = p_estabelecimento_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Comanda não encontrada';
  END IF;

  -- Calcular novos totais
  v_novo_valor_pago := v_valor_pago_atual + p_valor;
  v_valor_restante := v_valor_total - v_novo_valor_pago;

  -- Validações
  IF p_valor <= 0 THEN
    RAISE EXCEPTION 'Valor deve ser maior que zero';
  END IF;

  IF v_valor_restante < -0.01 THEN
    RAISE EXCEPTION 'Valor informado (R$ %) excede o restante (R$ %)', 
      ROUND(p_valor::numeric, 2), 
      ROUND((v_valor_total - v_valor_pago_atual)::numeric, 2);
  END IF;

  -- Determinar status de pagamento
  IF v_valor_restante <= 0.01 THEN
    v_novo_status := 'quitado';
  ELSE
    v_novo_status := 'parcial';
  END IF;

  -- Inserir pagamento
  INSERT INTO public.pagamentos (comanda_id, estabelecimento_id, valor, metodo, registrado_por)
  VALUES (p_comanda_id, p_estabelecimento_id, p_valor, p_metodo, p_registrado_por)
  RETURNING id INTO v_pagamento_id;

  -- Inserir pagamento_itens se fornecidos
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

      -- Atualizar quantidade_ja_paga no item
      UPDATE public.comanda_itens
      SET quantidade_ja_paga = quantidade_ja_paga + (v_item->>'quantidade')::integer
      WHERE id = (v_item->>'comanda_item_id')::uuid;
    END LOOP;
  END IF;

  -- Atualizar comanda
  UPDATE public.comandas
  SET 
    valor_pago = v_novo_valor_pago,
    status_pagamento = v_novo_status,
    -- Se totalmente pago, fechar a comanda
    status = CASE WHEN v_novo_status = 'quitado' THEN 'fechada' ELSE status END,
    closed_at = CASE WHEN v_novo_status = 'quitado' THEN now() ELSE closed_at END,
    em_edicao_por = CASE WHEN v_novo_status = 'quitado' THEN NULL ELSE em_edicao_por END,
    em_edicao_em = CASE WHEN v_novo_status = 'quitado' THEN NULL ELSE em_edicao_em END
  WHERE id = p_comanda_id;

  RETURN jsonb_build_object(
    'pagamento_id', v_pagamento_id,
    'valor_pago', v_novo_valor_pago,
    'valor_restante', GREATEST(0, v_valor_restante),
    'status_pagamento', v_novo_status,
    'fechada', v_novo_status = 'quitado'
  );
END;
$$;
