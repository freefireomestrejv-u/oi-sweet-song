
-- Table for chamadas (calls between team members)
CREATE TABLE public.chamadas (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  estabelecimento_id UUID NOT NULL REFERENCES public.estabelecimentos(id),
  emitido_por UUID NOT NULL REFERENCES public.usuarios(id),
  destinatario_id UUID REFERENCES public.usuarios(id),
  conteudo TEXT NOT NULL,
  criado_em TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  visto_em TIMESTAMP WITH TIME ZONE,
  visto_por UUID REFERENCES public.usuarios(id)
);

ALTER TABLE public.chamadas ENABLE ROW LEVEL SECURITY;

CREATE POLICY "admin_select_chamadas" ON public.chamadas FOR SELECT
  USING (belongs_to_estabelecimento(estabelecimento_id) AND is_admin());

CREATE POLICY "admin_insert_chamadas" ON public.chamadas FOR INSERT
  WITH CHECK (belongs_to_estabelecimento(estabelecimento_id) AND is_admin());

CREATE POLICY "admin_update_chamadas" ON public.chamadas FOR UPDATE
  USING (belongs_to_estabelecimento(estabelecimento_id) AND is_admin());

CREATE POLICY "atendente_select_chamadas" ON public.chamadas FOR SELECT
  USING (belongs_to_estabelecimento(estabelecimento_id) AND is_atendente() 
    AND (destinatario_id IS NULL OR destinatario_id = (SELECT u.id FROM public.usuarios u WHERE u.auth_user_id = auth.uid() LIMIT 1)));

CREATE POLICY "atendente_insert_chamadas" ON public.chamadas FOR INSERT
  WITH CHECK (belongs_to_estabelecimento(estabelecimento_id) AND is_atendente());

CREATE POLICY "atendente_update_chamadas" ON public.chamadas FOR UPDATE
  USING (belongs_to_estabelecimento(estabelecimento_id) AND is_atendente() 
    AND (destinatario_id IS NULL OR destinatario_id = (SELECT u.id FROM public.usuarios u WHERE u.auth_user_id = auth.uid() LIMIT 1)));

ALTER PUBLICATION supabase_realtime ADD TABLE public.chamadas;
