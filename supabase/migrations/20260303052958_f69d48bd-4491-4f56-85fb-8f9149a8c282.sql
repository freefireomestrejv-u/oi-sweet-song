
UPDATE planos 
SET modulos_permitidos = ARRAY['dashboard', 'cardapio', 'caixa', 'gastos', 'dre', 'configuracoes', 'comandas', 'estoque', 'insumos', 'preparos', 'compras', 'central_balcao']
WHERE id = 'a127e523-402a-4617-a416-10d7b7c1db68';
