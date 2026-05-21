
-- Atribuir plano Business ao estabelecimento principal (CEO)
INSERT INTO public.assinaturas (estabelecimento_id, plano_id)
SELECT 'abf434bb-f54f-4143-b634-c607d7513531', id FROM public.planos WHERE nome = 'Business';

-- Atribuir plano Essencial aos demais estabelecimentos existentes que não têm assinatura
INSERT INTO public.assinaturas (estabelecimento_id, plano_id)
SELECT e.id, p.id
FROM public.estabelecimentos e
CROSS JOIN public.planos p
WHERE p.nome = 'Essencial'
  AND e.id != 'abf434bb-f54f-4143-b634-c607d7513531'
  AND NOT EXISTS (SELECT 1 FROM public.assinaturas a WHERE a.estabelecimento_id = e.id);
