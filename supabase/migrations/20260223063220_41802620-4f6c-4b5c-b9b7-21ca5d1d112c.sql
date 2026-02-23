
-- Recreate helper functions with SECURITY DEFINER to avoid infinite recursion on usuarios RLS

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.usuarios WHERE auth_user_id = auth.uid() AND tipo = 'admin' AND ativo = true
  );
$$;

CREATE OR REPLACE FUNCTION public.is_atendente()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.usuarios WHERE auth_user_id = auth.uid() AND tipo = 'atendente' AND ativo = true
  );
$$;

CREATE OR REPLACE FUNCTION public.is_balconista()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.usuarios WHERE auth_user_id = auth.uid() AND tipo = 'balconista' AND ativo = true
  );
$$;

CREATE OR REPLACE FUNCTION public.get_user_estabelecimento_id()
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT estabelecimento_id FROM public.usuarios WHERE auth_user_id = auth.uid() LIMIT 1;
$$;
