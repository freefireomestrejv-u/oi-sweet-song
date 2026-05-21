
-- Add daily sequential number column to comandas
ALTER TABLE public.comandas
  ADD COLUMN IF NOT EXISTS numero_diario integer NOT NULL DEFAULT 0;

-- Function to get next daily number for an establishment
CREATE OR REPLACE FUNCTION public.get_next_numero_diario(p_estabelecimento_id uuid)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_next integer;
BEGIN
  SELECT COALESCE(MAX(numero_diario), 0) + 1
  INTO v_next
  FROM public.comandas
  WHERE estabelecimento_id = p_estabelecimento_id
    AND DATE(created_at AT TIME ZONE 'America/Sao_Paulo') = DATE(NOW() AT TIME ZONE 'America/Sao_Paulo');
  
  RETURN v_next;
END;
$$;

-- Trigger function to auto-assign numero_diario on insert
CREATE OR REPLACE FUNCTION public.auto_numero_diario()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  NEW.numero_diario := public.get_next_numero_diario(NEW.estabelecimento_id);
  RETURN NEW;
END;
$$;

-- Create trigger
DROP TRIGGER IF EXISTS trg_auto_numero_diario ON public.comandas;
CREATE TRIGGER trg_auto_numero_diario
  BEFORE INSERT ON public.comandas
  FOR EACH ROW
  EXECUTE FUNCTION public.auto_numero_diario();
