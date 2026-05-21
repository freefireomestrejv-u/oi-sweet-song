
-- Update Início plan modules to include the requested ones
UPDATE planos 
SET modulos_permitidos = ARRAY['dashboard', 'cardapio', 'caixa', 'gastos', 'dre', 'configuracoes', 'comandas', 'estoque', 'insumos', 'preparos', 'compras']
WHERE id = 'a127e523-402a-4617-a416-10d7b7c1db68';

-- Create subscription for vitorsoaresdrx@gmail.com on Início plan
INSERT INTO assinaturas (estabelecimento_id, plano_id, status, periodo, inicio_em)
VALUES (
  'abf434bb-f54f-4143-b634-c607d7513531',
  'a127e523-402a-4617-a416-10d7b7c1db68',
  'ativa',
  'mensal',
  now()
)
ON CONFLICT (estabelecimento_id) 
DO UPDATE SET plano_id = EXCLUDED.plano_id, status = 'ativa', inicio_em = now();
