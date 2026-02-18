-- Fase 3: Hierarquia pai-filho de estabelecimentos
-- Adiciona parent_id para agrupar unidades sob uma conta principal

ALTER TABLE public.estabelecimentos 
  ADD COLUMN IF NOT EXISTS parent_id uuid REFERENCES public.estabelecimentos(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_estabelecimentos_parent_id ON public.estabelecimentos(parent_id);

-- Função para verificar se o usuário é admin de um grupo (parent) ou de uma unidade filha
CREATE OR REPLACE FUNCTION public.get_grupo_estabelecimentos(p_user_id uuid DEFAULT NULL)
RETURNS uuid[]
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
  WITH meu_estab AS (
    SELECT estabelecimento_id FROM public.usuarios 
    WHERE auth_user_id = COALESCE(p_user_id, auth.uid()) 
    LIMIT 1
  ),
  raiz AS (
    -- Se o meu estabelecimento tem parent, o raiz é o parent. Senão, sou o raiz.
    SELECT COALESCE(e.parent_id, e.id) AS root_id
    FROM public.estabelecimentos e
    JOIN meu_estab m ON m.estabelecimento_id = e.id
  )
  SELECT ARRAY(
    SELECT e.id FROM public.estabelecimentos e, raiz r
    WHERE e.id = r.root_id OR e.parent_id = r.root_id
  );
$$;

-- Função para criar uma nova unidade filha (chamada por edge function ou admin)
CREATE OR REPLACE FUNCTION public.criar_unidade_filha(
  p_nome text,
  p_parent_id uuid
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_novo_id uuid;
BEGIN
  -- Verificar se quem chama é admin do parent
  IF NOT (
    SELECT EXISTS (
      SELECT 1 FROM public.usuarios 
      WHERE auth_user_id = auth.uid() 
        AND estabelecimento_id = p_parent_id 
        AND tipo = 'admin' 
        AND ativo = true
    )
  ) THEN
    RAISE EXCEPTION 'Apenas o administrador do estabelecimento pode criar unidades';
  END IF;

  INSERT INTO public.estabelecimentos (nome, parent_id)
  VALUES (p_nome, p_parent_id)
  RETURNING id INTO v_novo_id;

  RETURN v_novo_id;
END;
$$;
