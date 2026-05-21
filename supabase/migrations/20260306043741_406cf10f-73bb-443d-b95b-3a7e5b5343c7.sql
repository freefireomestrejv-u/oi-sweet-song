UPDATE public.planos 
SET modulos_permitidos = array_append(modulos_permitidos, 'promocoes') 
WHERE id = 'a127e523-402a-4617-a416-10d7b7c1db68' 
AND NOT ('promocoes' = ANY(modulos_permitidos));