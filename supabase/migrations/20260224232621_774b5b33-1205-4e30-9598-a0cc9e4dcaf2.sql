
-- Fix: get_plano_estabelecimento should resolve to root (parent) establishment's plan
-- so that child units inherit the owner's subscription
CREATE OR REPLACE FUNCTION public.get_plano_estabelecimento(p_estabelecimento_id uuid DEFAULT NULL)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_estab_id uuid;
  v_root_id uuid;
  v_result jsonb;
BEGIN
  v_estab_id := COALESCE(p_estabelecimento_id, get_user_estabelecimento_id());

  -- Resolve to root establishment (if has parent, use parent; otherwise use self)
  SELECT COALESCE(e.parent_id, e.id) INTO v_root_id
  FROM estabelecimentos e
  WHERE e.id = v_estab_id;

  -- If we couldn't find the establishment, fall back to passed id
  IF v_root_id IS NULL THEN
    v_root_id := v_estab_id;
  END IF;

  -- Look up subscription for the root establishment
  SELECT jsonb_build_object(
    'plano_id', p.id,
    'nome', p.nome,
    'modulos_permitidos', p.modulos_permitidos,
    'max_unidades', p.max_unidades
  ) INTO v_result
  FROM assinaturas a
  JOIN planos p ON p.id = a.plano_id
  WHERE a.estabelecimento_id = v_root_id
    AND a.status = 'ativa'
  LIMIT 1;

  RETURN v_result;
END;
$$;
