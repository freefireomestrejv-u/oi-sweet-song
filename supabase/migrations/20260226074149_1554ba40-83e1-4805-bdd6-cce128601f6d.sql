
-- Table for daily insights per establishment
CREATE TABLE public.consultor_insights (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  estabelecimento_id UUID NOT NULL REFERENCES public.estabelecimentos(id) ON DELETE CASCADE,
  conteudo TEXT NOT NULL,
  data_referencia DATE NOT NULL DEFAULT CURRENT_DATE,
  criado_em TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(estabelecimento_id, data_referencia)
);

ALTER TABLE public.consultor_insights ENABLE ROW LEVEL SECURITY;

CREATE POLICY "admin_select_consultor_insights" ON public.consultor_insights
  FOR SELECT USING (belongs_to_estabelecimento(estabelecimento_id) AND is_admin());

CREATE POLICY "admin_insert_consultor_insights" ON public.consultor_insights
  FOR INSERT WITH CHECK (belongs_to_estabelecimento(estabelecimento_id) AND is_admin());

-- Table for chat messages
CREATE TABLE public.consultor_mensagens (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  estabelecimento_id UUID NOT NULL REFERENCES public.estabelecimentos(id) ON DELETE CASCADE,
  usuario_id UUID NOT NULL REFERENCES public.usuarios(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('user', 'assistant')),
  conteudo TEXT NOT NULL,
  criado_em TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

ALTER TABLE public.consultor_mensagens ENABLE ROW LEVEL SECURITY;

CREATE POLICY "admin_select_consultor_mensagens" ON public.consultor_mensagens
  FOR SELECT USING (belongs_to_estabelecimento(estabelecimento_id) AND is_admin());

CREATE POLICY "admin_insert_consultor_mensagens" ON public.consultor_mensagens
  FOR INSERT WITH CHECK (belongs_to_estabelecimento(estabelecimento_id) AND is_admin());

CREATE POLICY "admin_delete_consultor_mensagens" ON public.consultor_mensagens
  FOR DELETE USING (belongs_to_estabelecimento(estabelecimento_id) AND is_admin());
