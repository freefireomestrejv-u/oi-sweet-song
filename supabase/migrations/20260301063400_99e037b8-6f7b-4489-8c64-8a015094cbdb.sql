
-- Add vinculacao fields to cardapio_digital_adicionais_grupos
-- vinculacao_tipo: 'todos' (all products), 'categoria' (specific category), 'produto' (specific product)
ALTER TABLE public.cardapio_digital_adicionais_grupos
  ADD COLUMN IF NOT EXISTS vinculacao_tipo text NOT NULL DEFAULT 'produto',
  ADD COLUMN IF NOT EXISTS categoria_id uuid REFERENCES public.cardapio_digital_categorias(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS max_selecoes integer;

-- Make produto_id nullable (for 'todos' and 'categoria' vinculacao types)
ALTER TABLE public.cardapio_digital_adicionais_grupos
  ALTER COLUMN produto_id DROP NOT NULL;
