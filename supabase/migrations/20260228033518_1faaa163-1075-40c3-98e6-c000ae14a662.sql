
UPDATE planos SET modulos_permitidos = array_append(modulos_permitidos, 'compras') WHERE nome IN ('Profissional', 'Business') AND NOT ('compras' = ANY(modulos_permitidos));
