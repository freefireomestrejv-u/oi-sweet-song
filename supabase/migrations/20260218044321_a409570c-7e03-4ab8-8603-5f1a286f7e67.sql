
-- 1. Adicionar campos a gastos_fixos
ALTER TABLE public.gastos_fixos
  ADD COLUMN IF NOT EXISTS observacao text,
  ADD COLUMN IF NOT EXISTS ativo boolean NOT NULL DEFAULT true;

-- 2. Adicionar observacao a gastos_variaveis
ALTER TABLE public.gastos_variaveis
  ADD COLUMN IF NOT EXISTS observacao text;

-- 3. Adicionar dia_fechamento a configuracoes_financeiras
ALTER TABLE public.configuracoes_financeiras
  ADD COLUMN IF NOT EXISTS dia_fechamento integer NOT NULL DEFAULT 1;

-- 4. Criar tabela de histórico de ciclos mensais
CREATE TABLE IF NOT EXISTS public.historico_ciclos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  estabelecimento_id uuid NOT NULL REFERENCES public.estabelecimentos(id),
  data_inicio date NOT NULL,
  data_fim date NOT NULL,
  total_fixos numeric NOT NULL DEFAULT 0,
  total_variaveis numeric NOT NULL DEFAULT 0,
  total_geral numeric NOT NULL DEFAULT 0,
  fechado_em timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 5. Criar tabela de itens fixos do histórico
CREATE TABLE IF NOT EXISTS public.historico_itens_fixos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ciclo_id uuid NOT NULL REFERENCES public.historico_ciclos(id) ON DELETE CASCADE,
  descricao text NOT NULL,
  valor numeric NOT NULL DEFAULT 0,
  observacao text,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 6. Criar tabela de itens variáveis do histórico
CREATE TABLE IF NOT EXISTS public.historico_itens_variaveis (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ciclo_id uuid NOT NULL REFERENCES public.historico_ciclos(id) ON DELETE CASCADE,
  descricao text NOT NULL,
  valor numeric NOT NULL DEFAULT 0,
  observacao text,
  data_lancamento date,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 7. Habilitar RLS nas novas tabelas
ALTER TABLE public.historico_ciclos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.historico_itens_fixos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.historico_itens_variaveis ENABLE ROW LEVEL SECURITY;

-- 8. Políticas RLS para historico_ciclos
CREATE POLICY "admin_select_historico_ciclos"
  ON public.historico_ciclos FOR SELECT
  USING (belongs_to_estabelecimento(estabelecimento_id) AND is_admin());

CREATE POLICY "admin_insert_historico_ciclos"
  ON public.historico_ciclos FOR INSERT
  WITH CHECK (belongs_to_estabelecimento(estabelecimento_id) AND is_admin());

-- 9. Políticas RLS para historico_itens_fixos
CREATE POLICY "admin_select_historico_itens_fixos"
  ON public.historico_itens_fixos FOR SELECT
  USING (EXISTS (
    SELECT 1 FROM public.historico_ciclos hc
    WHERE hc.id = historico_itens_fixos.ciclo_id
      AND belongs_to_estabelecimento(hc.estabelecimento_id)
      AND is_admin()
  ));

CREATE POLICY "admin_insert_historico_itens_fixos"
  ON public.historico_itens_fixos FOR INSERT
  WITH CHECK (EXISTS (
    SELECT 1 FROM public.historico_ciclos hc
    WHERE hc.id = historico_itens_fixos.ciclo_id
      AND belongs_to_estabelecimento(hc.estabelecimento_id)
      AND is_admin()
  ));

-- 10. Políticas RLS para historico_itens_variaveis
CREATE POLICY "admin_select_historico_itens_variaveis"
  ON public.historico_itens_variaveis FOR SELECT
  USING (EXISTS (
    SELECT 1 FROM public.historico_ciclos hc
    WHERE hc.id = historico_itens_variaveis.ciclo_id
      AND belongs_to_estabelecimento(hc.estabelecimento_id)
      AND is_admin()
  ));

CREATE POLICY "admin_insert_historico_itens_variaveis"
  ON public.historico_itens_variaveis FOR INSERT
  WITH CHECK (EXISTS (
    SELECT 1 FROM public.historico_ciclos hc
    WHERE hc.id = historico_itens_variaveis.ciclo_id
      AND belongs_to_estabelecimento(hc.estabelecimento_id)
      AND is_admin()
  ));

-- 11. Função RPC atômica para fechar ciclo mensal
CREATE OR REPLACE FUNCTION public.fechar_ciclo_mensal(
  p_estabelecimento_id uuid,
  p_data_inicio date,
  p_data_fim date
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_ciclo_id uuid;
  v_total_fixos numeric;
  v_total_variaveis numeric;
BEGIN
  -- Verificar se ciclo já foi fechado para este período
  IF EXISTS (
    SELECT 1 FROM public.historico_ciclos
    WHERE estabelecimento_id = p_estabelecimento_id
      AND data_inicio = p_data_inicio
      AND data_fim = p_data_fim
  ) THEN
    RETURN jsonb_build_object('sucesso', false, 'erro', 'Ciclo já fechado para este período');
  END IF;

  -- Calcular total de fixos ativos
  SELECT COALESCE(SUM(valor), 0) INTO v_total_fixos
  FROM public.gastos_fixos
  WHERE estabelecimento_id = p_estabelecimento_id AND ativo = true;

  -- Calcular total de variáveis do período
  SELECT COALESCE(SUM(valor), 0) INTO v_total_variaveis
  FROM public.gastos_variaveis
  WHERE estabelecimento_id = p_estabelecimento_id
    AND (data_referencia IS NULL OR data_referencia BETWEEN p_data_inicio AND p_data_fim);

  -- Criar registro de histórico
  INSERT INTO public.historico_ciclos (
    estabelecimento_id, data_inicio, data_fim,
    total_fixos, total_variaveis, total_geral
  )
  VALUES (
    p_estabelecimento_id, p_data_inicio, p_data_fim,
    v_total_fixos, v_total_variaveis, v_total_fixos + v_total_variaveis
  )
  RETURNING id INTO v_ciclo_id;

  -- Snapshot dos gastos fixos ativos
  INSERT INTO public.historico_itens_fixos (ciclo_id, descricao, valor, observacao)
  SELECT v_ciclo_id, descricao, valor, observacao
  FROM public.gastos_fixos
  WHERE estabelecimento_id = p_estabelecimento_id AND ativo = true;

  -- Snapshot dos gastos variáveis do período
  INSERT INTO public.historico_itens_variaveis (ciclo_id, descricao, valor, observacao, data_lancamento)
  SELECT v_ciclo_id, descricao, valor, observacao, data_referencia
  FROM public.gastos_variaveis
  WHERE estabelecimento_id = p_estabelecimento_id
    AND (data_referencia IS NULL OR data_referencia BETWEEN p_data_inicio AND p_data_fim);

  -- Excluir gastos variáveis do período fechado
  DELETE FROM public.gastos_variaveis
  WHERE estabelecimento_id = p_estabelecimento_id
    AND (data_referencia IS NULL OR data_referencia BETWEEN p_data_inicio AND p_data_fim);

  RETURN jsonb_build_object(
    'sucesso', true,
    'ciclo_id', v_ciclo_id,
    'total_fixos', v_total_fixos,
    'total_variaveis', v_total_variaveis,
    'total_geral', v_total_fixos + v_total_variaveis
  );
END;
$$;
