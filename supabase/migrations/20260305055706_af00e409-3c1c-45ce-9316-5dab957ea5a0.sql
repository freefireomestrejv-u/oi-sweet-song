
ALTER TABLE public.cardapio_digital_adicionais_grupos
  ADD COLUMN IF NOT EXISTS categoria_ids uuid[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS produto_ids uuid[] NOT NULL DEFAULT '{}';

-- Migrate existing single-value data to arrays
UPDATE public.cardapio_digital_adicionais_grupos
SET categoria_ids = ARRAY[categoria_id]
WHERE categoria_id IS NOT NULL AND categoria_ids = '{}';

UPDATE public.cardapio_digital_adicionais_grupos
SET produto_ids = ARRAY[produto_id]
WHERE produto_id IS NOT NULL AND produto_ids = '{}';
