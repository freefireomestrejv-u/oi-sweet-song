-- 1. Fix user to be "dono" (owner) instead of "funcionario"
UPDATE usuarios
SET tipo_conta = 'dono'
WHERE id = '02077124-28c8-4884-b71b-77d07e8672e9';

-- 2. Assign Essencial plan to the establishment
INSERT INTO assinaturas (estabelecimento_id, plano_id, status)
SELECT 'b8a129d7-3749-41d8-908d-9a7b707893fa', p.id, 'ativa'
FROM planos p
WHERE p.nome = 'Essencial'
LIMIT 1
ON CONFLICT (estabelecimento_id) DO UPDATE
SET plano_id = EXCLUDED.plano_id, status = 'ativa';