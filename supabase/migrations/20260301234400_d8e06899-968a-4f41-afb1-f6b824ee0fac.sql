
-- Table for daily menu items (itens do dia)
CREATE TABLE public.cardapio_digital_itens_diarios (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  cardapio_id UUID NOT NULL REFERENCES public.cardapio_digital(id) ON DELETE CASCADE,
  categoria_id UUID NOT NULL REFERENCES public.cardapio_digital_categorias(id) ON DELETE CASCADE,
  nome TEXT NOT NULL,
  descricao TEXT,
  preco NUMERIC NOT NULL DEFAULT 0,
  foto_url TEXT,
  data_referencia DATE NOT NULL DEFAULT CURRENT_DATE,
  arquivado BOOLEAN NOT NULL DEFAULT false,
  criado_em TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.cardapio_digital_itens_diarios ENABLE ROW LEVEL SECURITY;

-- Owner policies (same pattern as other cardapio tables)
CREATE POLICY "owner_insert_cdid" ON public.cardapio_digital_itens_diarios
  FOR INSERT WITH CHECK (owns_cardapio_digital(cardapio_id));

CREATE POLICY "owner_update_cdid" ON public.cardapio_digital_itens_diarios
  FOR UPDATE USING (owns_cardapio_digital(cardapio_id));

CREATE POLICY "owner_delete_cdid" ON public.cardapio_digital_itens_diarios
  FOR DELETE USING (owns_cardapio_digital(cardapio_id));

CREATE POLICY "public_select_cdid" ON public.cardapio_digital_itens_diarios
  FOR SELECT USING (true);

-- Index for fast daily queries
CREATE INDEX idx_cdid_cardapio_data ON public.cardapio_digital_itens_diarios(cardapio_id, data_referencia, arquivado);

-- Function to auto-archive daily items at midnight São Paulo time
-- Called by pg_cron
CREATE OR REPLACE FUNCTION public.arquivar_itens_diarios()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  hoje_brasilia DATE;
BEGIN
  hoje_brasilia := (now() AT TIME ZONE 'America/Sao_Paulo')::date;
  UPDATE cardapio_digital_itens_diarios
  SET arquivado = true
  WHERE arquivado = false
    AND data_referencia < hoje_brasilia;
END;
$$;
