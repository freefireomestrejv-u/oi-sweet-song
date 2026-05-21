
-- Create table for purchase invoices (notas de compra)
CREATE TABLE public.notas_compras (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  estabelecimento_id UUID NOT NULL REFERENCES public.estabelecimentos(id),
  usuario_id UUID NOT NULL REFERENCES public.usuarios(id),
  data_compra DATE NOT NULL DEFAULT CURRENT_DATE,
  fornecedor TEXT,
  cnpj_fornecedor TEXT,
  numero_nota TEXT,
  valor_total NUMERIC NOT NULL DEFAULT 0,
  descricao_itens TEXT,
  foto_url TEXT,
  criado_em TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.notas_compras ENABLE ROW LEVEL SECURITY;

-- Policies
CREATE POLICY "Users can view their establishment purchases"
  ON public.notas_compras FOR SELECT
  USING (belongs_to_estabelecimento(estabelecimento_id));

CREATE POLICY "Users can insert purchases for their establishment"
  ON public.notas_compras FOR INSERT
  WITH CHECK (belongs_to_estabelecimento(estabelecimento_id));

CREATE POLICY "Users can update their establishment purchases"
  ON public.notas_compras FOR UPDATE
  USING (belongs_to_estabelecimento(estabelecimento_id));

CREATE POLICY "Users can delete their establishment purchases"
  ON public.notas_compras FOR DELETE
  USING (belongs_to_estabelecimento(estabelecimento_id));

-- Index for filtering by establishment and date
CREATE INDEX idx_notas_compras_estab_data ON public.notas_compras(estabelecimento_id, data_compra DESC);

-- Storage bucket for invoice photos
INSERT INTO storage.buckets (id, name, public) VALUES ('notas-compras', 'notas-compras', true);

CREATE POLICY "Users can upload invoice photos"
  ON storage.objects FOR INSERT
  WITH CHECK (bucket_id = 'notas-compras');

CREATE POLICY "Anyone can view invoice photos"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'notas-compras');

CREATE POLICY "Users can delete their invoice photos"
  ON storage.objects FOR DELETE
  USING (bucket_id = 'notas-compras');
