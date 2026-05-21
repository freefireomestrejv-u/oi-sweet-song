-- Add column to store production time in seconds on comanda
ALTER TABLE public.comandas
ADD COLUMN tempo_producao_segundos integer DEFAULT NULL;

-- Add comment for documentation
COMMENT ON COLUMN public.comandas.tempo_producao_segundos IS 'Tempo total de produção em segundos, calculado quando status_producao muda para concluido';