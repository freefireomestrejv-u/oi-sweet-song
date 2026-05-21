
-- Tabela de planos disponíveis
CREATE TABLE public.planos (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  nome text NOT NULL UNIQUE,
  descricao text,
  modulos_permitidos text[] NOT NULL DEFAULT '{}',
  max_unidades integer NOT NULL DEFAULT 1,
  preco_mensal numeric NOT NULL DEFAULT 0,
  ativo boolean NOT NULL DEFAULT true,
  criado_em timestamp with time zone NOT NULL DEFAULT now()
);

-- Tabela de assinaturas (vincula estabelecimento a um plano)
CREATE TABLE public.assinaturas (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  estabelecimento_id uuid NOT NULL REFERENCES public.estabelecimentos(id) ON DELETE CASCADE,
  plano_id uuid NOT NULL REFERENCES public.planos(id),
  status text NOT NULL DEFAULT 'ativa',
  inicio_em timestamp with time zone NOT NULL DEFAULT now(),
  expira_em timestamp with time zone,
  criado_em timestamp with time zone NOT NULL DEFAULT now(),
  UNIQUE(estabelecimento_id)
);

-- Enable RLS
ALTER TABLE public.planos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.assinaturas ENABLE ROW LEVEL SECURITY;

-- Planos são públicos para leitura (qualquer autenticado pode ver)
CREATE POLICY "select_planos" ON public.planos
  FOR SELECT TO authenticated
  USING (true);

-- Assinaturas: cada usuário vê a do seu estabelecimento
CREATE POLICY "select_assinatura" ON public.assinaturas
  FOR SELECT TO authenticated
  USING (belongs_to_estabelecimento(estabelecimento_id));

-- Apenas admins podem gerenciar assinaturas
CREATE POLICY "admin_update_assinatura" ON public.assinaturas
  FOR UPDATE TO authenticated
  USING (belongs_to_estabelecimento(estabelecimento_id) AND is_admin());

CREATE POLICY "admin_insert_assinatura" ON public.assinaturas
  FOR INSERT TO authenticated
  WITH CHECK (belongs_to_estabelecimento(estabelecimento_id) AND is_admin());

-- Seed: inserir os 3 planos com módulos
INSERT INTO public.planos (nome, descricao, modulos_permitidos, max_unidades, preco_mensal) VALUES
(
  'Essencial',
  'Controle financeiro básico para pequenos estabelecimentos',
  ARRAY['dashboard', 'cardapio', 'caixa', 'gastos', 'dre', 'relatorios_basicos', 'configuracoes', 'vendas_rapidas'],
  1,
  0
),
(
  'Profissional',
  'Operação completa com comandas, estoque e equipe',
  ARRAY['dashboard', 'cardapio', 'caixa', 'gastos', 'dre', 'relatorios_basicos', 'configuracoes', 'vendas_rapidas', 'comandas', 'central_balcao', 'cozinha', 'insumos', 'preparos', 'producao', 'estoque', 'metas', 'relatorios_avancados', 'funcionarios'],
  3,
  0
),
(
  'Business',
  'Gestão avançada para redes e múltiplas unidades',
  ARRAY['dashboard', 'cardapio', 'caixa', 'gastos', 'dre', 'relatorios_basicos', 'configuracoes', 'vendas_rapidas', 'comandas', 'central_balcao', 'cozinha', 'insumos', 'preparos', 'producao', 'estoque', 'metas', 'relatorios_avancados', 'funcionarios', 'dashboard_consolidado', 'dashboard_gerencial', 'projecao_estoque', 'mix_ideal', 'validade', 'perdas', 'historico_financeiro', 'ifood'],
  999,
  0
);

-- Função para obter o plano do estabelecimento atual (SECURITY DEFINER para uso em gates)
CREATE OR REPLACE FUNCTION public.get_plano_estabelecimento(p_estabelecimento_id uuid DEFAULT NULL)
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT jsonb_build_object(
    'plano_id', p.id,
    'nome', p.nome,
    'modulos_permitidos', p.modulos_permitidos,
    'max_unidades', p.max_unidades
  )
  FROM assinaturas a
  JOIN planos p ON p.id = a.plano_id
  WHERE a.estabelecimento_id = COALESCE(p_estabelecimento_id, get_user_estabelecimento_id())
    AND a.status = 'ativa'
  LIMIT 1;
$$;

-- Trigger: ao criar um novo estabelecimento, atribuir plano Essencial automaticamente
CREATE OR REPLACE FUNCTION public.auto_assign_plano_essencial()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_plano_id uuid;
BEGIN
  SELECT id INTO v_plano_id FROM public.planos WHERE nome = 'Essencial' LIMIT 1;
  
  IF v_plano_id IS NOT NULL THEN
    INSERT INTO public.assinaturas (estabelecimento_id, plano_id)
    VALUES (NEW.id, v_plano_id);
  END IF;
  
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_auto_plano_essencial
  AFTER INSERT ON public.estabelecimentos
  FOR EACH ROW
  EXECUTE FUNCTION public.auto_assign_plano_essencial();
