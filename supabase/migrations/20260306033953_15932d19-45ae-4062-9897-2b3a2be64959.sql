UPDATE public.planos
SET modulos_permitidos = array_remove(modulos_permitidos, 'central_balcao')
WHERE id = 'a127e523-402a-4617-a416-10d7b7c1db68';