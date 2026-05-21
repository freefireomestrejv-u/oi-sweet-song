
UPDATE planos 
SET modulos_permitidos = ARRAY['dashboard','cardapio','caixa','gastos','dre','configuracoes','comandas','estoque','compras']
WHERE nome = 'Início';
