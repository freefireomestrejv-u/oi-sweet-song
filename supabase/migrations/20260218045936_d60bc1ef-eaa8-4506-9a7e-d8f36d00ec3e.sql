-- Add tax configuration columns to configuracoes_financeiras
ALTER TABLE public.configuracoes_financeiras
  ADD COLUMN IF NOT EXISTS tipo_imposto TEXT DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS percentual_imposto NUMERIC DEFAULT 0,
  ADD COLUMN IF NOT EXISTS valor_das NUMERIC DEFAULT 0;

-- Comment explaining the columns
COMMENT ON COLUMN public.configuracoes_financeiras.tipo_imposto IS 'Tipo de imposto: fixo (DAS) ou percentual';
COMMENT ON COLUMN public.configuracoes_financeiras.percentual_imposto IS 'Percentual de imposto sobre faturamento';
COMMENT ON COLUMN public.configuracoes_financeiras.valor_das IS 'Valor fixo mensal da Guia DAS';