UPDATE public.planos
SET modulos_permitidos = array_append(modulos_permitidos, 'ifood')
WHERE id = 'a127e523-402a-4617-a416-10d7b7c1db68'
  AND NOT ('ifood' = ANY(modulos_permitidos));