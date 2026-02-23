-- Drop old SELECT policy
DROP POLICY IF EXISTS "select_estabelecimento" ON public.estabelecimentos;

-- New SELECT policy: allow seeing all establishments in the user's group
CREATE POLICY "select_estabelecimento" ON public.estabelecimentos
  FOR SELECT TO authenticated
  USING (
    id = ANY(public.get_grupo_estabelecimentos())
  );