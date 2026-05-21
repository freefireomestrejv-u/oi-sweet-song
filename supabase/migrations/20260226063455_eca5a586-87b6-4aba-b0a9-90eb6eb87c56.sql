
-- Add weekly schedule mode to cardapio_digital
ALTER TABLE public.cardapio_digital 
ADD COLUMN modo_cardapio text NOT NULL DEFAULT 'fixo';

-- Add "fixa" flag to categories (appears every day)
ALTER TABLE public.cardapio_digital_categorias 
ADD COLUMN fixa boolean NOT NULL DEFAULT false;

-- Add dias_semana array to products (0=domingo, 1=segunda, ..., 6=sábado)
ALTER TABLE public.cardapio_digital_produtos 
ADD COLUMN dias_semana integer[] NOT NULL DEFAULT '{}';
