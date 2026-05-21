
-- Add column to store suggestion category IDs for cart upsell
ALTER TABLE public.cardapio_digital 
ADD COLUMN categorias_sugestao uuid[] DEFAULT '{}'::uuid[];

COMMENT ON COLUMN public.cardapio_digital.categorias_sugestao IS 'IDs das categorias exibidas como sugestão no carrinho (ex: bebidas, sobremesas)';
