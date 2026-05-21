
-- Add nota fiscal fields to gastos_variaveis
ALTER TABLE public.gastos_variaveis
  ADD COLUMN tem_nota boolean NOT NULL DEFAULT false,
  ADD COLUMN cnpj_nota text DEFAULT NULL,
  ADD COLUMN info_adicional text DEFAULT NULL;
