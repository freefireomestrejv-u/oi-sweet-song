
CREATE TABLE public.notas (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  estabelecimento_id UUID NOT NULL REFERENCES public.estabelecimentos(id),
  usuario_id UUID NOT NULL REFERENCES public.usuarios(id),
  titulo TEXT NOT NULL DEFAULT '',
  conteudo TEXT NOT NULL DEFAULT '',
  cor TEXT NOT NULL DEFAULT 'amarelo' CHECK (cor IN ('vermelho', 'amarelo', 'verde')),
  fixada BOOLEAN NOT NULL DEFAULT false,
  criado_em TIMESTAMPTZ NOT NULL DEFAULT now(),
  atualizado_em TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.notas ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Usuários veem notas do próprio estabelecimento"
ON public.notas FOR SELECT
USING (belongs_to_estabelecimento(estabelecimento_id));

CREATE POLICY "Usuários criam notas no próprio estabelecimento"
ON public.notas FOR INSERT
WITH CHECK (belongs_to_estabelecimento(estabelecimento_id));

CREATE POLICY "Usuários atualizam notas do próprio estabelecimento"
ON public.notas FOR UPDATE
USING (belongs_to_estabelecimento(estabelecimento_id));

CREATE POLICY "Usuários deletam notas do próprio estabelecimento"
ON public.notas FOR DELETE
USING (belongs_to_estabelecimento(estabelecimento_id));

CREATE INDEX idx_notas_estabelecimento ON public.notas(estabelecimento_id);
CREATE INDEX idx_notas_ordenacao ON public.notas(fixada DESC, cor, criado_em DESC);
