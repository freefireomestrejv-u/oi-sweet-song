
-- Add setor column to produtos (for print routing)
ALTER TABLE public.produtos
  ADD COLUMN IF NOT EXISTS setor text NOT NULL DEFAULT 'cozinha';

-- Create fila_impressao table
CREATE TABLE IF NOT EXISTS public.fila_impressao (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  comanda_id uuid NOT NULL,
  item_id uuid NOT NULL,
  estabelecimento_id uuid NOT NULL,
  setor text NOT NULL DEFAULT 'cozinha',
  status text NOT NULL DEFAULT 'pendente', -- pendente | impresso | erro
  tentativas integer NOT NULL DEFAULT 0,
  impresso_em timestamp with time zone,
  criado_em timestamp with time zone NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.fila_impressao ENABLE ROW LEVEL SECURITY;

-- RLS Policies for admin
CREATE POLICY "admin_select_fila_impressao"
  ON public.fila_impressao FOR SELECT
  USING (belongs_to_estabelecimento(estabelecimento_id) AND is_admin());

CREATE POLICY "admin_insert_fila_impressao"
  ON public.fila_impressao FOR INSERT
  WITH CHECK (belongs_to_estabelecimento(estabelecimento_id) AND is_admin());

CREATE POLICY "admin_update_fila_impressao"
  ON public.fila_impressao FOR UPDATE
  USING (belongs_to_estabelecimento(estabelecimento_id) AND is_admin());

-- RLS Policies for atendente
CREATE POLICY "atendente_select_fila_impressao"
  ON public.fila_impressao FOR SELECT
  USING (belongs_to_estabelecimento(estabelecimento_id) AND is_atendente());

CREATE POLICY "atendente_insert_fila_impressao"
  ON public.fila_impressao FOR INSERT
  WITH CHECK (belongs_to_estabelecimento(estabelecimento_id) AND is_atendente());

CREATE POLICY "atendente_update_fila_impressao"
  ON public.fila_impressao FOR UPDATE
  USING (belongs_to_estabelecimento(estabelecimento_id) AND is_atendente());

-- Index for fast queries
CREATE INDEX IF NOT EXISTS idx_fila_impressao_status_setor 
  ON public.fila_impressao(estabelecimento_id, setor, status);

CREATE INDEX IF NOT EXISTS idx_fila_impressao_item_id 
  ON public.fila_impressao(item_id);

CREATE INDEX IF NOT EXISTS idx_fila_impressao_comanda_id 
  ON public.fila_impressao(comanda_id);
