-- Update belongs_to_estabelecimento to check entire group for admin users
CREATE OR REPLACE FUNCTION public.belongs_to_estabelecimento(estab_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT EXISTS (
    SELECT 1 FROM public.usuarios 
    WHERE auth_user_id = auth.uid() 
      AND ativo = true
      AND (
        -- Direct match (same as before)
        estabelecimento_id = estab_id
        -- OR admin/dono can access any unit in their group
        OR (
          tipo = 'admin'
          AND estab_id = ANY(public.get_grupo_estabelecimentos())
        )
      )
  );
$function$;