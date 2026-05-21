
UPDATE planos SET modulos_permitidos = array_append(modulos_permitidos, 'ifood')
WHERE nome IN ('Crescimento', 'Profissional') AND NOT ('ifood' = ANY(modulos_permitidos));
