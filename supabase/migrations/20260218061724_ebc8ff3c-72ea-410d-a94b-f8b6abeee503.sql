
-- Tabela de metas financeiras
CREATE TABLE public.metas_financeiras (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  estabelecimento_id UUID NOT NULL,
  tipo TEXT NOT NULL, -- 'faturamento_bruto' | 'lucro_liquido' | 'ticket_medio' | 'qtd_vendas'
  valor_meta NUMERIC NOT NULL DEFAULT 0,
  periodo TEXT NOT NULL DEFAULT 'mensal', -- 'mensal' | 'semanal' | 'anual' | 'personalizado'
  data_inicio DATE NOT NULL,
  data_fim DATE NOT NULL,
  descricao TEXT,
  ativo BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.metas_financeiras ENABLE ROW LEVEL SECURITY;

-- RLS Policies
CREATE POLICY "admin_select_metas"
  ON public.metas_financeiras FOR SELECT
  USING (belongs_to_estabelecimento(estabelecimento_id) AND is_admin());

CREATE POLICY "admin_insert_metas"
  ON public.metas_financeiras FOR INSERT
  WITH CHECK (belongs_to_estabelecimento(estabelecimento_id) AND is_admin());

CREATE POLICY "admin_update_metas"
  ON public.metas_financeiras FOR UPDATE
  USING (belongs_to_estabelecimento(estabelecimento_id) AND is_admin());

CREATE POLICY "admin_delete_metas"
  ON public.metas_financeiras FOR DELETE
  USING (belongs_to_estabelecimento(estabelecimento_id) AND is_admin());

-- Trigger to update updated_at
CREATE OR REPLACE FUNCTION public.update_metas_financeiras_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = public;

CREATE TRIGGER update_metas_financeiras_updated_at
  BEFORE UPDATE ON public.metas_financeiras
  FOR EACH ROW
  EXECUTE FUNCTION public.update_metas_financeiras_updated_at();
