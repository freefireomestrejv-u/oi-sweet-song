
-- Add promotion tracking columns to comanda_itens
-- preco_original: the original price before any discount (null = no discount was applied)
-- percentual_desconto: the discount percentage applied (0 = no discount)
ALTER TABLE public.comanda_itens
  ADD COLUMN IF NOT EXISTS preco_original numeric DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS percentual_desconto numeric NOT NULL DEFAULT 0;
