
CREATE TABLE public.tour_completados (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  usuario_id uuid NOT NULL,
  tela text NOT NULL,
  completado_em timestamp with time zone NOT NULL DEFAULT now(),
  UNIQUE(usuario_id, tela)
);

ALTER TABLE public.tour_completados ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own tours" ON public.tour_completados
  FOR SELECT USING (usuario_id IN (SELECT id FROM usuarios WHERE auth_user_id = auth.uid()));

CREATE POLICY "Users can insert own tours" ON public.tour_completados
  FOR INSERT WITH CHECK (usuario_id IN (SELECT id FROM usuarios WHERE auth_user_id = auth.uid()));
