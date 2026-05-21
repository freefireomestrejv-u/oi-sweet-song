
-- Add limites JSONB column to planos
ALTER TABLE public.planos ADD COLUMN IF NOT EXISTS limites jsonb DEFAULT '{}'::jsonb;

-- Update Essencial → Início (R$47)
UPDATE public.planos SET
  nome = 'Início',
  descricao = 'Dê o primeiro passo com o pé direito',
  preco_mensal = 47,
  max_unidades = 1,
  modulos_permitidos = ARRAY['dashboard','cardapio','caixa','gastos','relatorios_basicos','configuracoes','vendas_rapidas','comandas','notas','alteracoes'],
  limites = '{"max_comandas_mes":100,"max_produtos":30}'::jsonb
WHERE id = 'a127e523-402a-4617-a416-10d7b7c1db68';

-- Update Profissional (R$197)
UPDATE public.planos SET
  descricao = 'Gestão completa, do operacional ao financeiro',
  preco_mensal = 197,
  max_unidades = 3,
  modulos_permitidos = ARRAY['dashboard','cardapio','caixa','gastos','dre','relatorios_basicos','configuracoes','vendas_rapidas','comandas','central_balcao','cozinha','insumos','preparos','producao','estoque','metas','funcionarios','cargos','promocoes','consultor_ia','compras','chamadas','notas','alteracoes','projecao_estoque','mix_ideal','validade','perdas','historico_financeiro'],
  limites = '{}'::jsonb
WHERE id = '3f823146-6152-43f4-bb52-f2c6d7dfa585';

-- Update Business (R$397)
UPDATE public.planos SET
  descricao = 'Para redes que operam em alta escala',
  preco_mensal = 397,
  max_unidades = 999,
  modulos_permitidos = ARRAY['dashboard','cardapio','caixa','gastos','dre','relatorios_basicos','configuracoes','vendas_rapidas','comandas','central_balcao','cozinha','insumos','preparos','producao','estoque','metas','relatorios_avancados','funcionarios','dashboard_consolidado','dashboard_gerencial','projecao_estoque','mix_ideal','validade','perdas','historico_financeiro','ifood','cargos','promocoes','consultor_ia','compras','chamadas','notas','alteracoes','whatsapp_bot'],
  limites = '{}'::jsonb
WHERE id = 'c5310925-f831-4edb-af6f-95bbc2e00330';

-- Insert new Crescimento plan (R$97)
INSERT INTO public.planos (nome, descricao, preco_mensal, max_unidades, ativo, modulos_permitidos, limites)
VALUES (
  'Crescimento',
  'Para quem está expandindo e precisa de controle',
  97,
  1,
  true,
  ARRAY['dashboard','cardapio','caixa','gastos','dre','relatorios_basicos','configuracoes','vendas_rapidas','comandas','central_balcao','cozinha','insumos','preparos','producao','estoque','compras','funcionarios','cargos','promocoes','chamadas','notas','alteracoes'],
  '{"max_funcionarios":3,"max_insumos":50,"max_fichas_tecnicas":30,"max_promocoes":3}'::jsonb
);
