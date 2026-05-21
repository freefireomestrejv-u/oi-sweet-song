
-- Add 'promocoes' module to Profissional and Business plans
UPDATE planos SET modulos_permitidos = array_append(modulos_permitidos, 'promocoes') WHERE nome IN ('Profissional', 'Business') AND NOT ('promocoes' = ANY(modulos_permitidos));
