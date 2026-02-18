
-- 1. Adiciona tipo 'balconista' ao enum existente (usuarios.tipo é text, sem enum, então apenas documentamos)
-- Criar função is_balconista security definer
CREATE OR REPLACE FUNCTION public.is_balconista()
  RETURNS boolean
  LANGUAGE sql
  STABLE SECURITY DEFINER
  SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.usuarios
    WHERE auth_user_id = auth.uid() AND tipo = 'balconista' AND ativo = true
  );
$$;

-- 2. Criar tabela pedidos_balcao para agrupamento de pedidos enviados ao balcão
CREATE TABLE IF NOT EXISTS public.pedidos_balcao (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  comanda_id uuid NOT NULL,
  estabelecimento_id uuid NOT NULL,
  criado_por uuid NOT NULL,
  status text NOT NULL DEFAULT 'novo', -- novo | visualizado | impresso
  criado_em timestamp with time zone NOT NULL DEFAULT now(),
  visualizado_em timestamp with time zone,
  impresso_em timestamp with time zone,
  CONSTRAINT fk_pedidos_balcao_comanda FOREIGN KEY (comanda_id) REFERENCES public.comandas(id) ON DELETE CASCADE,
  CONSTRAINT fk_pedidos_balcao_estabelecimento FOREIGN KEY (estabelecimento_id) REFERENCES public.estabelecimentos(id) ON DELETE CASCADE,
  CONSTRAINT fk_pedidos_balcao_usuario FOREIGN KEY (criado_por) REFERENCES public.usuarios(id)
);

-- 3. Tabela de itens do pedido no balcão (snapshot dos itens enviados)
CREATE TABLE IF NOT EXISTS public.pedidos_balcao_itens (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  pedido_balcao_id uuid NOT NULL,
  item_id uuid NOT NULL,
  nome_produto text NOT NULL,
  quantidade integer NOT NULL DEFAULT 1,
  modo text NOT NULL DEFAULT 'aqui',
  observacao_item text,
  CONSTRAINT fk_pedidos_balcao_itens_pedido FOREIGN KEY (pedido_balcao_id) REFERENCES public.pedidos_balcao(id) ON DELETE CASCADE
);

-- 4. Habilitar RLS
ALTER TABLE public.pedidos_balcao ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pedidos_balcao_itens ENABLE ROW LEVEL SECURITY;

-- 5. Políticas RLS pedidos_balcao
-- Admin: CRUD completo
CREATE POLICY admin_select_pedidos_balcao ON public.pedidos_balcao
  FOR SELECT USING (belongs_to_estabelecimento(estabelecimento_id) AND is_admin());

CREATE POLICY admin_insert_pedidos_balcao ON public.pedidos_balcao
  FOR INSERT WITH CHECK (belongs_to_estabelecimento(estabelecimento_id) AND is_admin());

CREATE POLICY admin_update_pedidos_balcao ON public.pedidos_balcao
  FOR UPDATE USING (belongs_to_estabelecimento(estabelecimento_id) AND is_admin());

CREATE POLICY admin_delete_pedidos_balcao ON public.pedidos_balcao
  FOR DELETE USING (belongs_to_estabelecimento(estabelecimento_id) AND is_admin());

-- Atendente: pode criar e ver
CREATE POLICY atendente_select_pedidos_balcao ON public.pedidos_balcao
  FOR SELECT USING (belongs_to_estabelecimento(estabelecimento_id) AND is_atendente());

CREATE POLICY atendente_insert_pedidos_balcao ON public.pedidos_balcao
  FOR INSERT WITH CHECK (belongs_to_estabelecimento(estabelecimento_id) AND is_atendente());

-- Balconista: pode ver e atualizar status
CREATE POLICY balconista_select_pedidos_balcao ON public.pedidos_balcao
  FOR SELECT USING (belongs_to_estabelecimento(estabelecimento_id) AND is_balconista());

CREATE POLICY balconista_update_pedidos_balcao ON public.pedidos_balcao
  FOR UPDATE USING (belongs_to_estabelecimento(estabelecimento_id) AND is_balconista());

-- 6. Políticas RLS pedidos_balcao_itens
CREATE POLICY admin_select_pedidos_balcao_itens ON public.pedidos_balcao_itens
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM public.pedidos_balcao pb WHERE pb.id = pedidos_balcao_itens.pedido_balcao_id AND belongs_to_estabelecimento(pb.estabelecimento_id) AND is_admin())
  );

CREATE POLICY admin_insert_pedidos_balcao_itens ON public.pedidos_balcao_itens
  FOR INSERT WITH CHECK (
    EXISTS (SELECT 1 FROM public.pedidos_balcao pb WHERE pb.id = pedidos_balcao_itens.pedido_balcao_id AND belongs_to_estabelecimento(pb.estabelecimento_id) AND is_admin())
  );

CREATE POLICY admin_delete_pedidos_balcao_itens ON public.pedidos_balcao_itens
  FOR DELETE USING (
    EXISTS (SELECT 1 FROM public.pedidos_balcao pb WHERE pb.id = pedidos_balcao_itens.pedido_balcao_id AND belongs_to_estabelecimento(pb.estabelecimento_id) AND is_admin())
  );

CREATE POLICY atendente_select_pedidos_balcao_itens ON public.pedidos_balcao_itens
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM public.pedidos_balcao pb WHERE pb.id = pedidos_balcao_itens.pedido_balcao_id AND belongs_to_estabelecimento(pb.estabelecimento_id) AND is_atendente())
  );

CREATE POLICY atendente_insert_pedidos_balcao_itens ON public.pedidos_balcao_itens
  FOR INSERT WITH CHECK (
    EXISTS (SELECT 1 FROM public.pedidos_balcao pb WHERE pb.id = pedidos_balcao_itens.pedido_balcao_id AND belongs_to_estabelecimento(pb.estabelecimento_id) AND is_atendente())
  );

CREATE POLICY balconista_select_pedidos_balcao_itens ON public.pedidos_balcao_itens
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM public.pedidos_balcao pb WHERE pb.id = pedidos_balcao_itens.pedido_balcao_id AND belongs_to_estabelecimento(pb.estabelecimento_id) AND is_balconista())
  );

-- 7. Habilitar Realtime para ambas as tabelas
ALTER PUBLICATION supabase_realtime ADD TABLE public.pedidos_balcao;
ALTER PUBLICATION supabase_realtime ADD TABLE public.pedidos_balcao_itens;
