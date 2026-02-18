
-- Add production tracking fields to comanda_itens
ALTER TABLE public.comanda_itens
  ADD COLUMN IF NOT EXISTS quantidade_pedida integer,
  ADD COLUMN IF NOT EXISTS quantidade_enviada integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS status_item text NOT NULL DEFAULT 'pendente',
  ADD COLUMN IF NOT EXISTS ordem_chegada timestamptz;

-- Backfill: set quantidade_pedida = quantidade for existing rows
UPDATE public.comanda_itens
SET quantidade_pedida = quantidade
WHERE quantidade_pedida IS NULL;

-- Now enforce NOT NULL
ALTER TABLE public.comanda_itens
  ALTER COLUMN quantidade_pedida SET NOT NULL,
  ALTER COLUMN quantidade_pedida SET DEFAULT 1;

-- Backfill ordem_chegada = created_at for existing rows
UPDATE public.comanda_itens
SET ordem_chegada = created_at
WHERE ordem_chegada IS NULL;

-- Enforce NOT NULL on ordem_chegada
ALTER TABLE public.comanda_itens
  ALTER COLUMN ordem_chegada SET NOT NULL,
  ALTER COLUMN ordem_chegada SET DEFAULT now();

-- Add check constraint: quantidade_enviada cannot exceed quantidade_pedida
ALTER TABLE public.comanda_itens
  ADD CONSTRAINT check_enviada_lte_pedida
  CHECK (quantidade_enviada <= quantidade_pedida);

-- Add check constraint: valid status_item values
ALTER TABLE public.comanda_itens
  ADD CONSTRAINT check_status_item
  CHECK (status_item IN ('pendente', 'em_preparo', 'parcial', 'concluido'));

-- Add status_producao to comandas table for kitchen-level tracking
ALTER TABLE public.comandas
  ADD COLUMN IF NOT EXISTS status_producao text NOT NULL DEFAULT 'pendente';

ALTER TABLE public.comandas
  ADD CONSTRAINT check_status_producao
  CHECK (status_producao IN ('pendente', 'em_preparo', 'parcial', 'concluido'));

-- Trigger to sync ordem_chegada = created_at when inserting items
CREATE OR REPLACE FUNCTION public.sync_ordem_chegada()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO 'public'
AS $$
BEGIN
  NEW.ordem_chegada := NEW.created_at;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_sync_ordem_chegada
BEFORE INSERT ON public.comanda_itens
FOR EACH ROW EXECUTE FUNCTION public.sync_ordem_chegada();
