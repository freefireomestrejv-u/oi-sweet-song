
-- Add esgotado column to products
ALTER TABLE public.cardapio_digital_produtos
ADD COLUMN esgotado boolean NOT NULL DEFAULT false;

-- Add pedido_minimo_entrega to cardapio_digital
ALTER TABLE public.cardapio_digital
ADD COLUMN pedido_minimo_entrega numeric DEFAULT NULL;
