-- Add lock columns to comandas
ALTER TABLE public.comandas
  ADD COLUMN IF NOT EXISTS em_edicao_por uuid REFERENCES public.usuarios(id) DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS em_edicao_em timestamptz DEFAULT NULL;