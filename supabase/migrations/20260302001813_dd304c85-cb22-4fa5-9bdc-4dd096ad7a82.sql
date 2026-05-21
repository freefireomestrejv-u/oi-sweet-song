INSERT INTO assinaturas (estabelecimento_id, plano_id, status)
VALUES ('b8a129d7-3749-41d8-908d-9a7b707893fa', 'a127e523-402a-4617-a416-10d7b7c1db68', 'ativa')
ON CONFLICT (estabelecimento_id) DO UPDATE
SET plano_id = 'a127e523-402a-4617-a416-10d7b7c1db68', status = 'ativa';