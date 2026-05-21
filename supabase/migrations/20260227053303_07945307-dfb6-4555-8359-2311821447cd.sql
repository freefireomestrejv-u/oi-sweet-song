-- Add sub_modo_balcao column for hybrid mode configuration
ALTER TABLE public.estabelecimentos 
ADD COLUMN IF NOT EXISTS sub_modo_balcao text NOT NULL DEFAULT 'numero_sequencial';

-- Add comment for documentation
COMMENT ON COLUMN public.estabelecimentos.sub_modo_balcao IS 'Sub-mode for balcão in hybrid mode: numero_sequencial or nome_cliente';