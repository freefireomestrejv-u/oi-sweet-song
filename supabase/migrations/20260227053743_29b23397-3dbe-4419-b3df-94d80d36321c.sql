-- Create categories for operational costs
CREATE TABLE public.categorias_custo_operacional (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  estabelecimento_id uuid NOT NULL REFERENCES public.estabelecimentos(id) ON DELETE CASCADE,
  nome text NOT NULL,
  criado_em timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.categorias_custo_operacional ENABLE ROW LEVEL SECURITY;

CREATE POLICY "admin_select_cat_custo_op" ON public.categorias_custo_operacional
  FOR SELECT USING (belongs_to_estabelecimento(estabelecimento_id) AND is_admin());

CREATE POLICY "admin_insert_cat_custo_op" ON public.categorias_custo_operacional
  FOR INSERT WITH CHECK (belongs_to_estabelecimento(estabelecimento_id) AND is_admin());

CREATE POLICY "admin_update_cat_custo_op" ON public.categorias_custo_operacional
  FOR UPDATE USING (belongs_to_estabelecimento(estabelecimento_id) AND is_admin());

CREATE POLICY "admin_delete_cat_custo_op" ON public.categorias_custo_operacional
  FOR DELETE USING (belongs_to_estabelecimento(estabelecimento_id) AND is_admin());

CREATE POLICY "atendente_select_cat_custo_op" ON public.categorias_custo_operacional
  FOR SELECT USING (belongs_to_estabelecimento(estabelecimento_id) AND is_atendente());

-- Add cost fields to existing adicionais config table
ALTER TABLE public.configuracoes_adicionais_comanda
  ADD COLUMN IF NOT EXISTS tem_custo boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS custo_unitario numeric NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS categoria_custo_id uuid REFERENCES public.categorias_custo_operacional(id) ON DELETE SET NULL;