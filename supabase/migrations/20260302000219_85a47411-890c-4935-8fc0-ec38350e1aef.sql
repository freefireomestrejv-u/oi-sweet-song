
-- History table for daily menu items (text only, no photos)
CREATE TABLE public.historico_cardapio_diario (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  cardapio_id UUID NOT NULL REFERENCES public.cardapio_digital(id) ON DELETE CASCADE,
  categoria_id UUID REFERENCES public.cardapio_digital_categorias(id) ON DELETE SET NULL,
  nome TEXT NOT NULL,
  descricao TEXT,
  preco NUMERIC NOT NULL DEFAULT 0,
  data_referencia DATE NOT NULL,
  criado_em TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.historico_cardapio_diario ENABLE ROW LEVEL SECURITY;

CREATE POLICY "owner_select_hcd" ON public.historico_cardapio_diario
  FOR SELECT USING (owns_cardapio_digital(cardapio_id));

CREATE POLICY "owner_insert_hcd" ON public.historico_cardapio_diario
  FOR INSERT WITH CHECK (owns_cardapio_digital(cardapio_id));

CREATE INDEX idx_hcd_cardapio_data ON public.historico_cardapio_diario(cardapio_id, data_referencia);

-- Rewrite the cleanup function to:
-- 1. Save history (text only)
-- 2. Collect photo paths for deletion
-- 3. Delete records from the table
-- Note: Storage deletion from SQL is not possible directly, so we store paths in a queue table
CREATE TABLE public.fila_limpeza_storage (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  bucket TEXT NOT NULL,
  path TEXT NOT NULL,
  criado_em TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.fila_limpeza_storage ENABLE ROW LEVEL SECURITY;

-- Only service role can access this queue
CREATE POLICY "service_only_fls" ON public.fila_limpeza_storage
  FOR ALL USING (false);

-- Updated function: saves history, queues photo deletions, deletes records
CREATE OR REPLACE FUNCTION public.arquivar_itens_diarios()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  hoje_brasilia DATE;
BEGIN
  hoje_brasilia := (now() AT TIME ZONE 'America/Sao_Paulo')::date;

  -- 1. Save text-only history for items that will be cleaned up
  INSERT INTO historico_cardapio_diario (cardapio_id, categoria_id, nome, descricao, preco, data_referencia)
  SELECT cardapio_id, categoria_id, nome, descricao, preco, data_referencia
  FROM cardapio_digital_itens_diarios
  WHERE arquivado = false
    AND data_referencia < hoje_brasilia;

  -- 2. Queue photo deletions (extract storage path from public URL)
  INSERT INTO fila_limpeza_storage (bucket, path)
  SELECT 'cardapio-digital',
         -- Extract path after '/object/public/cardapio-digital/'
         substring(foto_url FROM '/object/public/cardapio-digital/(.+)$')
  FROM cardapio_digital_itens_diarios
  WHERE arquivado = false
    AND data_referencia < hoje_brasilia
    AND foto_url IS NOT NULL
    AND foto_url != ''
    AND foto_url LIKE '%/object/public/cardapio-digital/%';

  -- 3. Delete the daily item records entirely (instead of just archiving)
  DELETE FROM cardapio_digital_itens_diarios
  WHERE arquivado = false
    AND data_referencia < hoje_brasilia;
END;
$function$;
