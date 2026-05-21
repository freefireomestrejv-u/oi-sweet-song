
-- Table for product price variations (e.g., sizes: Small, Medium, Large)
CREATE TABLE public.cardapio_digital_produto_variacoes (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  produto_id UUID NOT NULL REFERENCES public.cardapio_digital_produtos(id) ON DELETE CASCADE,
  nome TEXT NOT NULL,
  preco NUMERIC NOT NULL DEFAULT 0,
  ordem INTEGER NOT NULL DEFAULT 0,
  criado_em TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.cardapio_digital_produto_variacoes ENABLE ROW LEVEL SECURITY;

-- Public read (same as products)
CREATE POLICY "public_select_cdpv" ON public.cardapio_digital_produto_variacoes
  FOR SELECT USING (true);

-- Owner can manage via product -> cardapio ownership
CREATE POLICY "owner_insert_cdpv" ON public.cardapio_digital_produto_variacoes
  FOR INSERT WITH CHECK (
    EXISTS (
      SELECT 1 FROM cardapio_digital_produtos p
      WHERE p.id = cardapio_digital_produto_variacoes.produto_id
        AND owns_cardapio_digital(p.cardapio_id)
    )
  );

CREATE POLICY "owner_update_cdpv" ON public.cardapio_digital_produto_variacoes
  FOR UPDATE USING (
    EXISTS (
      SELECT 1 FROM cardapio_digital_produtos p
      WHERE p.id = cardapio_digital_produto_variacoes.produto_id
        AND owns_cardapio_digital(p.cardapio_id)
    )
  );

CREATE POLICY "owner_delete_cdpv" ON public.cardapio_digital_produto_variacoes
  FOR DELETE USING (
    EXISTS (
      SELECT 1 FROM cardapio_digital_produtos p
      WHERE p.id = cardapio_digital_produto_variacoes.produto_id
        AND owns_cardapio_digital(p.cardapio_id)
    )
  );

-- Add flag to products table
ALTER TABLE public.cardapio_digital_produtos
  ADD COLUMN tem_variacoes BOOLEAN NOT NULL DEFAULT false;
