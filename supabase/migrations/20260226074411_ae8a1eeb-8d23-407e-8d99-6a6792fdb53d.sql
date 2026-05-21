
UPDATE public.planos SET modulos_permitidos = array_append(modulos_permitidos, 'consultor_ia') 
WHERE nome IN ('Profissional', 'Business') 
AND NOT ('consultor_ia' = ANY(modulos_permitidos));
