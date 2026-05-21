
-- Create promocoes table
CREATE TABLE public.promocoes (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  estabelecimento_id UUID NOT NULL REFERENCES public.estabelecimentos(id) ON DELETE CASCADE,
  criado_por UUID NOT NULL REFERENCES public.usuarios(id),
  percentual_desconto NUMERIC NOT NULL CHECK (percentual_desconto > 0 AND percentual_desconto <= 100),
  abrangencia TEXT NOT NULL DEFAULT 'todos', -- 'todos' or 'especificos'
  inicio_em TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  fim_em TIMESTAMP WITH TIME ZONE NOT NULL,
  status TEXT NOT NULL DEFAULT 'ativa', -- 'ativa', 'encerrada', 'expirada'
  criado_em TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create promocao_produtos table (only used when abrangencia = 'especificos')
CREATE TABLE public.promocao_produtos (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  promocao_id UUID NOT NULL REFERENCES public.promocoes(id) ON DELETE CASCADE,
  produto_id UUID NOT NULL REFERENCES public.produtos(id) ON DELETE CASCADE,
  UNIQUE(promocao_id, produto_id)
);

-- Enable RLS
ALTER TABLE public.promocoes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.promocao_produtos ENABLE ROW LEVEL SECURITY;

-- RLS policies for promocoes
CREATE POLICY "admin_select_promocoes" ON public.promocoes FOR SELECT
  USING (belongs_to_estabelecimento(estabelecimento_id) AND is_admin());

CREATE POLICY "admin_insert_promocoes" ON public.promocoes FOR INSERT
  WITH CHECK (belongs_to_estabelecimento(estabelecimento_id) AND is_admin());

CREATE POLICY "admin_update_promocoes" ON public.promocoes FOR UPDATE
  USING (belongs_to_estabelecimento(estabelecimento_id) AND is_admin());

CREATE POLICY "admin_delete_promocoes" ON public.promocoes FOR DELETE
  USING (belongs_to_estabelecimento(estabelecimento_id) AND is_admin());

CREATE POLICY "atendente_select_promocoes" ON public.promocoes FOR SELECT
  USING (belongs_to_estabelecimento(estabelecimento_id) AND is_atendente());

-- RLS policies for promocao_produtos
CREATE POLICY "admin_select_promocao_produtos" ON public.promocao_produtos FOR SELECT
  USING (EXISTS (SELECT 1 FROM promocoes p WHERE p.id = promocao_produtos.promocao_id AND belongs_to_estabelecimento(p.estabelecimento_id) AND is_admin()));

CREATE POLICY "admin_insert_promocao_produtos" ON public.promocao_produtos FOR INSERT
  WITH CHECK (EXISTS (SELECT 1 FROM promocoes p WHERE p.id = promocao_produtos.promocao_id AND belongs_to_estabelecimento(p.estabelecimento_id) AND is_admin()));

CREATE POLICY "admin_delete_promocao_produtos" ON public.promocao_produtos FOR DELETE
  USING (EXISTS (SELECT 1 FROM promocoes p WHERE p.id = promocao_produtos.promocao_id AND belongs_to_estabelecimento(p.estabelecimento_id) AND is_admin()));

CREATE POLICY "atendente_select_promocao_produtos" ON public.promocao_produtos FOR SELECT
  USING (EXISTS (SELECT 1 FROM promocoes p WHERE p.id = promocao_produtos.promocao_id AND belongs_to_estabelecimento(p.estabelecimento_id) AND is_atendente()));

-- Index for fast lookups
CREATE INDEX idx_promocoes_estabelecimento_status ON public.promocoes(estabelecimento_id, status);
CREATE INDEX idx_promocoes_fim_em ON public.promocoes(fim_em) WHERE status = 'ativa';
