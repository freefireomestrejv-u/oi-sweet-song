
-- ============================================================
-- FASE 1: Gestão de Perdas e Validade
-- ============================================================

-- 1. Tabela de lotes de insumos (controle por lote com validade)
CREATE TABLE IF NOT EXISTS public.lotes_insumos (
  id             uuid    NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  insumo_id      uuid    NOT NULL REFERENCES public.insumos(id) ON DELETE CASCADE,
  estabelecimento_id uuid NOT NULL REFERENCES public.estabelecimentos(id) ON DELETE CASCADE,
  lote           text    NULL,
  quantidade     numeric NOT NULL DEFAULT 0,
  data_validade  date    NOT NULL,
  data_entrada   timestamp with time zone NOT NULL DEFAULT now(),
  custo_unitario numeric NOT NULL DEFAULT 0,
  usuario_id     uuid    NULL REFERENCES public.usuarios(id),
  ativo          boolean NOT NULL DEFAULT true,
  created_at     timestamp with time zone NOT NULL DEFAULT now()
);

-- 2. RLS para lotes_insumos
ALTER TABLE public.lotes_insumos ENABLE ROW LEVEL SECURITY;

CREATE POLICY admin_select_lotes_insumos ON public.lotes_insumos
  FOR SELECT USING (belongs_to_estabelecimento(estabelecimento_id) AND is_admin());

CREATE POLICY admin_insert_lotes_insumos ON public.lotes_insumos
  FOR INSERT WITH CHECK (belongs_to_estabelecimento(estabelecimento_id) AND is_admin());

CREATE POLICY admin_update_lotes_insumos ON public.lotes_insumos
  FOR UPDATE USING (belongs_to_estabelecimento(estabelecimento_id) AND is_admin());

CREATE POLICY admin_delete_lotes_insumos ON public.lotes_insumos
  FOR DELETE USING (belongs_to_estabelecimento(estabelecimento_id) AND is_admin());

-- 3. Tabela de lotes de preparos (controle por lote com validade)
CREATE TABLE IF NOT EXISTS public.lotes_preparos (
  id             uuid    NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  preparo_id     uuid    NOT NULL REFERENCES public.preparos(id) ON DELETE CASCADE,
  estabelecimento_id uuid NOT NULL REFERENCES public.estabelecimentos(id) ON DELETE CASCADE,
  lote           text    NULL,
  quantidade     numeric NOT NULL DEFAULT 0,
  data_validade  date    NOT NULL,
  data_entrada   timestamp with time zone NOT NULL DEFAULT now(),
  custo_unitario numeric NOT NULL DEFAULT 0,
  usuario_id     uuid    NULL REFERENCES public.usuarios(id),
  ativo          boolean NOT NULL DEFAULT true,
  created_at     timestamp with time zone NOT NULL DEFAULT now()
);

-- 4. RLS para lotes_preparos
ALTER TABLE public.lotes_preparos ENABLE ROW LEVEL SECURITY;

CREATE POLICY admin_select_lotes_preparos ON public.lotes_preparos
  FOR SELECT USING (belongs_to_estabelecimento(estabelecimento_id) AND is_admin());

CREATE POLICY admin_insert_lotes_preparos ON public.lotes_preparos
  FOR INSERT WITH CHECK (belongs_to_estabelecimento(estabelecimento_id) AND is_admin());

CREATE POLICY admin_update_lotes_preparos ON public.lotes_preparos
  FOR UPDATE USING (belongs_to_estabelecimento(estabelecimento_id) AND is_admin());

CREATE POLICY admin_delete_lotes_preparos ON public.lotes_preparos
  FOR DELETE USING (belongs_to_estabelecimento(estabelecimento_id) AND is_admin());

-- 5. Estender tabela perdas existente com novos campos
ALTER TABLE public.perdas
  ADD COLUMN IF NOT EXISTS tipo_perda   text   NOT NULL DEFAULT 'manual',
  ADD COLUMN IF NOT EXISTS insumo_id    uuid   NULL REFERENCES public.insumos(id),
  ADD COLUMN IF NOT EXISTS preparo_id   uuid   NULL REFERENCES public.preparos(id),
  ADD COLUMN IF NOT EXISTS lote_id      uuid   NULL,
  ADD COLUMN IF NOT EXISTS valor_unitario_base numeric NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS observacao   text   NULL;

-- 6. Índices para performance
CREATE INDEX IF NOT EXISTS idx_lotes_insumos_insumo_id ON public.lotes_insumos(insumo_id);
CREATE INDEX IF NOT EXISTS idx_lotes_insumos_data_validade ON public.lotes_insumos(data_validade);
CREATE INDEX IF NOT EXISTS idx_lotes_insumos_estabelecimento ON public.lotes_insumos(estabelecimento_id);
CREATE INDEX IF NOT EXISTS idx_lotes_preparos_preparo_id ON public.lotes_preparos(preparo_id);
CREATE INDEX IF NOT EXISTS idx_lotes_preparos_data_validade ON public.lotes_preparos(data_validade);
CREATE INDEX IF NOT EXISTS idx_perdas_tipo_perda ON public.perdas(tipo_perda);
CREATE INDEX IF NOT EXISTS idx_perdas_insumo_id ON public.perdas(insumo_id);
CREATE INDEX IF NOT EXISTS idx_perdas_preparo_id ON public.perdas(preparo_id);

-- 7. Função para buscar alertas de validade (insumos + preparos)
CREATE OR REPLACE FUNCTION public.get_alertas_validade()
RETURNS jsonb
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_estab_id uuid;
  v_hoje     date;
  v_resultado jsonb;
BEGIN
  v_estab_id := public.get_user_estabelecimento_id();
  v_hoje     := CURRENT_DATE;

  SELECT jsonb_build_object(
    'insumos', COALESCE((
      SELECT jsonb_agg(jsonb_build_object(
        'id',            li.id,
        'tipo',          'insumo',
        'nome',          i.nome,
        'lote',          li.lote,
        'quantidade',    li.quantidade,
        'unidade',       i.unidade_medida,
        'data_validade', li.data_validade,
        'dias_restantes', (li.data_validade - v_hoje),
        'status',        CASE
                           WHEN li.data_validade < v_hoje THEN 'vencido'
                           WHEN li.data_validade <= v_hoje + 3 THEN 'critico'
                           WHEN li.data_validade <= v_hoje + 7 THEN 'proximo'
                           ELSE 'ok'
                         END
      ) ORDER BY li.data_validade ASC)
      FROM public.lotes_insumos li
      JOIN public.insumos i ON i.id = li.insumo_id
      WHERE li.estabelecimento_id = v_estab_id
        AND li.ativo = true
        AND li.quantidade > 0
        AND li.data_validade <= v_hoje + 7
    ), '[]'::jsonb),
    'preparos', COALESCE((
      SELECT jsonb_agg(jsonb_build_object(
        'id',            lp.id,
        'tipo',          'preparo',
        'nome',          p.nome,
        'lote',          lp.lote,
        'quantidade',    lp.quantidade,
        'unidade',       p.unidade_medida,
        'data_validade', lp.data_validade,
        'dias_restantes', (lp.data_validade - v_hoje),
        'status',        CASE
                           WHEN lp.data_validade < v_hoje THEN 'vencido'
                           WHEN lp.data_validade <= v_hoje + 3 THEN 'critico'
                           WHEN lp.data_validade <= v_hoje + 7 THEN 'proximo'
                           ELSE 'ok'
                         END
      ) ORDER BY lp.data_validade ASC)
      FROM public.lotes_preparos lp
      JOIN public.preparos p ON p.id = lp.preparo_id
      WHERE lp.estabelecimento_id = v_estab_id
        AND lp.ativo = true
        AND lp.quantidade > 0
        AND lp.data_validade <= v_hoje + 7
    ), '[]'::jsonb)
  ) INTO v_resultado;

  RETURN v_resultado;
END;
$$;
