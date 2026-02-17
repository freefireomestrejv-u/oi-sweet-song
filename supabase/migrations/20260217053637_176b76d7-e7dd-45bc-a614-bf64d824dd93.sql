
-- 1. Criar tabela categorias
CREATE TABLE public.categorias (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  estabelecimento_id UUID NOT NULL REFERENCES public.estabelecimentos(id),
  nome TEXT NOT NULL,
  ativo BOOLEAN NOT NULL DEFAULT true,
  ordem_exibicao INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE (estabelecimento_id, nome)
);

ALTER TABLE public.categorias ENABLE ROW LEVEL SECURITY;

-- Admin CRUD
CREATE POLICY "admin_select_categorias" ON public.categorias FOR SELECT
  USING (belongs_to_estabelecimento(estabelecimento_id));

CREATE POLICY "admin_insert_categorias" ON public.categorias FOR INSERT
  WITH CHECK (belongs_to_estabelecimento(estabelecimento_id) AND is_admin());

CREATE POLICY "admin_update_categorias" ON public.categorias FOR UPDATE
  USING (belongs_to_estabelecimento(estabelecimento_id) AND is_admin());

CREATE POLICY "admin_delete_categorias" ON public.categorias FOR DELETE
  USING (belongs_to_estabelecimento(estabelecimento_id) AND is_admin());

-- 2. Alterar tabela produtos: adicionar categoria_id e ordem_exibicao
-- Primeiro criar uma categoria padrão para produtos existentes via função
-- Adicionar coluna como nullable primeiro, popular, depois tornar NOT NULL
ALTER TABLE public.produtos ADD COLUMN categoria_id UUID REFERENCES public.categorias(id);
ALTER TABLE public.produtos ADD COLUMN ordem_exibicao INTEGER NOT NULL DEFAULT 0;

-- Criar função para migrar produtos existentes
CREATE OR REPLACE FUNCTION public._migrar_produtos_sem_categoria()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  estab RECORD;
  cat_id UUID;
BEGIN
  FOR estab IN SELECT DISTINCT estabelecimento_id FROM public.produtos WHERE categoria_id IS NULL
  LOOP
    INSERT INTO public.categorias (estabelecimento_id, nome, ativo, ordem_exibicao)
    VALUES (estab.estabelecimento_id, 'Geral', true, 0)
    ON CONFLICT (estabelecimento_id, nome) DO UPDATE SET nome = 'Geral'
    RETURNING id INTO cat_id;

    UPDATE public.produtos SET categoria_id = cat_id
    WHERE estabelecimento_id = estab.estabelecimento_id AND categoria_id IS NULL;
  END LOOP;
END;
$$;

SELECT public._migrar_produtos_sem_categoria();
DROP FUNCTION public._migrar_produtos_sem_categoria();

-- Agora tornar NOT NULL
ALTER TABLE public.produtos ALTER COLUMN categoria_id SET NOT NULL;
