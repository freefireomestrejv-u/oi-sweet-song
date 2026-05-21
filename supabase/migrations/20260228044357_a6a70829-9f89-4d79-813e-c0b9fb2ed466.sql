
-- Add chamadas, notas, alteracoes to Profissional plan
UPDATE public.planos
SET modulos_permitidos = array_cat(modulos_permitidos, ARRAY['chamadas', 'notas', 'alteracoes'])
WHERE nome = 'Profissional'
  AND NOT (modulos_permitidos @> ARRAY['chamadas']);

-- Add chamadas, notas, alteracoes to Business plan
UPDATE public.planos
SET modulos_permitidos = array_cat(modulos_permitidos, ARRAY['chamadas', 'notas', 'alteracoes'])
WHERE nome = 'Business'
  AND NOT (modulos_permitidos @> ARRAY['chamadas']);
