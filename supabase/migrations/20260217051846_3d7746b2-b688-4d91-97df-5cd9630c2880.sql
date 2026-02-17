
-- =============================================
-- 1. TABELAS BASE
-- =============================================

-- Estabelecimentos (tenant principal)
CREATE TABLE public.estabelecimentos (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  nome TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Usuarios (perfil vinculado ao auth.users)
CREATE TABLE public.usuarios (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  auth_user_id UUID NOT NULL UNIQUE,
  estabelecimento_id UUID NOT NULL REFERENCES public.estabelecimentos(id) ON DELETE CASCADE,
  nome TEXT NOT NULL,
  email TEXT NOT NULL,
  tipo TEXT NOT NULL DEFAULT 'atendente' CHECK (tipo IN ('admin', 'atendente')),
  ativo BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_usuarios_auth_user_id ON public.usuarios(auth_user_id);
CREATE INDEX idx_usuarios_estabelecimento_id ON public.usuarios(estabelecimento_id);

-- Configurações financeiras
CREATE TABLE public.configuracoes_financeiras (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  estabelecimento_id UUID NOT NULL REFERENCES public.estabelecimentos(id) ON DELETE CASCADE,
  taxa_credito_percentual NUMERIC(5,2) NOT NULL DEFAULT 0,
  taxa_debito_percentual NUMERIC(5,2) NOT NULL DEFAULT 0,
  regime_tributario TEXT,
  aliquota_percentual NUMERIC(5,2) NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_config_fin_estab ON public.configuracoes_financeiras(estabelecimento_id);

-- Produtos (cardápio base)
CREATE TABLE public.produtos (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  estabelecimento_id UUID NOT NULL REFERENCES public.estabelecimentos(id) ON DELETE CASCADE,
  nome TEXT NOT NULL,
  preco_custo NUMERIC(12,2) NOT NULL DEFAULT 0,
  preco_venda NUMERIC(12,2) NOT NULL DEFAULT 0,
  ativo BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_produtos_estab ON public.produtos(estabelecimento_id);

-- Trigger: validar preco_venda >= preco_custo
CREATE OR REPLACE FUNCTION public.validar_preco_produto()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.preco_venda < NEW.preco_custo THEN
    RAISE EXCEPTION 'preco_venda não pode ser menor que preco_custo';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = public;

CREATE TRIGGER trg_validar_preco_produto
BEFORE INSERT OR UPDATE ON public.produtos
FOR EACH ROW EXECUTE FUNCTION public.validar_preco_produto();

-- Estoque (1 por produto)
CREATE TABLE public.estoque (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  produto_id UUID NOT NULL UNIQUE REFERENCES public.produtos(id) ON DELETE CASCADE,
  quantidade_atual INTEGER NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Movimentações de estoque
CREATE TABLE public.movimentacoes_estoque (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  produto_id UUID NOT NULL REFERENCES public.produtos(id) ON DELETE CASCADE,
  tipo TEXT NOT NULL CHECK (tipo IN ('entrada', 'venda', 'perda', 'ajuste')),
  quantidade INTEGER NOT NULL,
  usuario_id UUID REFERENCES public.usuarios(id),
  observacao TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_mov_estoque_produto ON public.movimentacoes_estoque(produto_id);

-- Comandas
CREATE TABLE public.comandas (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  estabelecimento_id UUID NOT NULL REFERENCES public.estabelecimentos(id) ON DELETE CASCADE,
  nome_cliente TEXT,
  status TEXT NOT NULL DEFAULT 'aberta' CHECK (status IN ('aberta', 'fechada', 'cancelada')),
  tipo_atendimento TEXT NOT NULL DEFAULT 'presencial',
  total_presencial NUMERIC(12,2) NOT NULL DEFAULT 0,
  total_viagem NUMERIC(12,2) NOT NULL DEFAULT 0,
  total_geral NUMERIC(12,2) NOT NULL DEFAULT 0,
  forma_pagamento TEXT CHECK (forma_pagamento IN ('pix', 'dinheiro', 'credito', 'debito') OR forma_pagamento IS NULL),
  usuario_responsavel_id UUID NOT NULL REFERENCES public.usuarios(id),
  data_abertura TIMESTAMPTZ NOT NULL DEFAULT (now() AT TIME ZONE 'America/Sao_Paulo'),
  data_fechamento TIMESTAMPTZ
);

CREATE INDEX idx_comandas_estab ON public.comandas(estabelecimento_id);
CREATE INDEX idx_comandas_status ON public.comandas(status);

-- Comanda itens
CREATE TABLE public.comanda_itens (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  comanda_id UUID NOT NULL REFERENCES public.comandas(id) ON DELETE CASCADE,
  produto_id UUID NOT NULL REFERENCES public.produtos(id),
  tipo_area TEXT NOT NULL CHECK (tipo_area IN ('presencial', 'viagem')),
  quantidade INTEGER NOT NULL DEFAULT 1,
  preco_unitario NUMERIC(12,2) NOT NULL,
  subtotal NUMERIC(12,2) NOT NULL
);

CREATE INDEX idx_comanda_itens_comanda ON public.comanda_itens(comanda_id);

-- Trigger: calcular subtotal automaticamente
CREATE OR REPLACE FUNCTION public.calcular_subtotal_item()
RETURNS TRIGGER AS $$
BEGIN
  NEW.subtotal := NEW.quantidade * NEW.preco_unitario;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = public;

CREATE TRIGGER trg_calcular_subtotal
BEFORE INSERT OR UPDATE ON public.comanda_itens
FOR EACH ROW EXECUTE FUNCTION public.calcular_subtotal_item();

-- Perdas
CREATE TABLE public.perdas (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  estabelecimento_id UUID NOT NULL REFERENCES public.estabelecimentos(id) ON DELETE CASCADE,
  produto_id UUID NOT NULL REFERENCES public.produtos(id),
  quantidade INTEGER NOT NULL,
  motivo TEXT,
  responsavel TEXT,
  valor_total_custo NUMERIC(12,2) NOT NULL DEFAULT 0,
  usuario_registro_id UUID NOT NULL REFERENCES public.usuarios(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_perdas_estab ON public.perdas(estabelecimento_id);

-- Gastos fixos
CREATE TABLE public.gastos_fixos (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  estabelecimento_id UUID NOT NULL REFERENCES public.estabelecimentos(id) ON DELETE CASCADE,
  descricao TEXT NOT NULL,
  valor NUMERIC(12,2) NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_gastos_fixos_estab ON public.gastos_fixos(estabelecimento_id);

-- Gastos variáveis
CREATE TABLE public.gastos_variaveis (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  estabelecimento_id UUID NOT NULL REFERENCES public.estabelecimentos(id) ON DELETE CASCADE,
  descricao TEXT NOT NULL,
  valor NUMERIC(12,2) NOT NULL DEFAULT 0,
  data_referencia DATE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_gastos_var_estab ON public.gastos_variaveis(estabelecimento_id);

-- iFood importações
CREATE TABLE public.ifood_importacoes (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  estabelecimento_id UUID NOT NULL REFERENCES public.estabelecimentos(id) ON DELETE CASCADE,
  periodo_inicio DATE,
  periodo_fim DATE,
  faturamento_bruto NUMERIC(12,2) NOT NULL DEFAULT 0,
  total_taxas NUMERIC(12,2) NOT NULL DEFAULT 0,
  faturamento_liquido NUMERIC(12,2) NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_ifood_estab ON public.ifood_importacoes(estabelecimento_id);

-- =============================================
-- 2. TRIGGER: Auto-criar estoque ao inserir produto
-- =============================================
CREATE OR REPLACE FUNCTION public.auto_criar_estoque()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.estoque (produto_id, quantidade_atual)
  VALUES (NEW.id, 0);
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = public;

CREATE TRIGGER trg_auto_criar_estoque
AFTER INSERT ON public.produtos
FOR EACH ROW EXECUTE FUNCTION public.auto_criar_estoque();

-- =============================================
-- 3. TRIGGER: Atualizar estoque via movimentação
-- =============================================
CREATE OR REPLACE FUNCTION public.atualizar_estoque_via_movimentacao()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.tipo = 'entrada' THEN
    UPDATE public.estoque SET quantidade_atual = quantidade_atual + NEW.quantidade, updated_at = now() WHERE produto_id = NEW.produto_id;
  ELSIF NEW.tipo IN ('venda', 'perda') THEN
    UPDATE public.estoque SET quantidade_atual = quantidade_atual - NEW.quantidade, updated_at = now() WHERE produto_id = NEW.produto_id;
  ELSIF NEW.tipo = 'ajuste' THEN
    UPDATE public.estoque SET quantidade_atual = NEW.quantidade, updated_at = now() WHERE produto_id = NEW.produto_id;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = public;

CREATE TRIGGER trg_atualizar_estoque
AFTER INSERT ON public.movimentacoes_estoque
FOR EACH ROW EXECUTE FUNCTION public.atualizar_estoque_via_movimentacao();

-- =============================================
-- 4. HELPER FUNCTIONS PARA RLS
-- =============================================

-- Obter estabelecimento_id do usuário autenticado
CREATE OR REPLACE FUNCTION public.get_user_estabelecimento_id()
RETURNS UUID AS $$
  SELECT estabelecimento_id FROM public.usuarios WHERE auth_user_id = auth.uid() LIMIT 1;
$$ LANGUAGE sql SECURITY DEFINER STABLE SET search_path = public;

-- Verificar se usuário é admin
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.usuarios WHERE auth_user_id = auth.uid() AND tipo = 'admin' AND ativo = true
  );
$$ LANGUAGE sql SECURITY DEFINER STABLE SET search_path = public;

-- Verificar se usuário pertence ao estabelecimento
CREATE OR REPLACE FUNCTION public.belongs_to_estabelecimento(estab_id UUID)
RETURNS BOOLEAN AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.usuarios WHERE auth_user_id = auth.uid() AND estabelecimento_id = estab_id AND ativo = true
  );
$$ LANGUAGE sql SECURITY DEFINER STABLE SET search_path = public;

-- =============================================
-- 5. ENABLE RLS EM TODAS AS TABELAS
-- =============================================
ALTER TABLE public.estabelecimentos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.usuarios ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.configuracoes_financeiras ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.produtos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.estoque ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.movimentacoes_estoque ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.comandas ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.comanda_itens ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.perdas ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.gastos_fixos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.gastos_variaveis ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ifood_importacoes ENABLE ROW LEVEL SECURITY;

-- =============================================
-- 6. RLS POLICIES
-- =============================================

-- ESTABELECIMENTOS: usuários veem apenas seu estabelecimento
CREATE POLICY "Usuarios veem seu estabelecimento"
  ON public.estabelecimentos FOR SELECT
  USING (public.belongs_to_estabelecimento(id));

CREATE POLICY "Admins atualizam seu estabelecimento"
  ON public.estabelecimentos FOR UPDATE
  USING (public.belongs_to_estabelecimento(id) AND public.is_admin());

-- USUARIOS: veem colegas do mesmo estabelecimento
CREATE POLICY "Usuarios veem colegas"
  ON public.usuarios FOR SELECT
  USING (estabelecimento_id = public.get_user_estabelecimento_id());

CREATE POLICY "Admins gerenciam usuarios"
  ON public.usuarios FOR INSERT
  WITH CHECK (estabelecimento_id = public.get_user_estabelecimento_id() AND public.is_admin());

CREATE POLICY "Admins atualizam usuarios"
  ON public.usuarios FOR UPDATE
  USING (estabelecimento_id = public.get_user_estabelecimento_id() AND public.is_admin());

CREATE POLICY "Admins removem usuarios"
  ON public.usuarios FOR DELETE
  USING (estabelecimento_id = public.get_user_estabelecimento_id() AND public.is_admin());

-- CONFIGURACOES FINANCEIRAS: apenas admin
CREATE POLICY "Admin acessa config financeira"
  ON public.configuracoes_financeiras FOR ALL
  USING (public.belongs_to_estabelecimento(estabelecimento_id) AND public.is_admin())
  WITH CHECK (public.belongs_to_estabelecimento(estabelecimento_id) AND public.is_admin());

-- PRODUTOS: todos do estabelecimento
CREATE POLICY "Usuarios acessam produtos"
  ON public.produtos FOR ALL
  USING (public.belongs_to_estabelecimento(estabelecimento_id))
  WITH CHECK (public.belongs_to_estabelecimento(estabelecimento_id));

-- ESTOQUE: todos do estabelecimento (via join com produto)
CREATE POLICY "Usuarios veem estoque"
  ON public.estoque FOR SELECT
  USING (EXISTS (
    SELECT 1 FROM public.produtos p WHERE p.id = produto_id AND public.belongs_to_estabelecimento(p.estabelecimento_id)
  ));

CREATE POLICY "Usuarios atualizam estoque"
  ON public.estoque FOR UPDATE
  USING (EXISTS (
    SELECT 1 FROM public.produtos p WHERE p.id = produto_id AND public.belongs_to_estabelecimento(p.estabelecimento_id)
  ));

-- MOVIMENTACOES ESTOQUE
CREATE POLICY "Usuarios acessam movimentacoes"
  ON public.movimentacoes_estoque FOR SELECT
  USING (EXISTS (
    SELECT 1 FROM public.produtos p WHERE p.id = produto_id AND public.belongs_to_estabelecimento(p.estabelecimento_id)
  ));

CREATE POLICY "Usuarios criam movimentacoes"
  ON public.movimentacoes_estoque FOR INSERT
  WITH CHECK (EXISTS (
    SELECT 1 FROM public.produtos p WHERE p.id = produto_id AND public.belongs_to_estabelecimento(p.estabelecimento_id)
  ));

-- COMANDAS: todos do estabelecimento
CREATE POLICY "Usuarios acessam comandas"
  ON public.comandas FOR ALL
  USING (public.belongs_to_estabelecimento(estabelecimento_id))
  WITH CHECK (public.belongs_to_estabelecimento(estabelecimento_id));

-- COMANDA ITENS: via comanda
CREATE POLICY "Usuarios acessam itens comanda"
  ON public.comanda_itens FOR ALL
  USING (EXISTS (
    SELECT 1 FROM public.comandas c WHERE c.id = comanda_id AND public.belongs_to_estabelecimento(c.estabelecimento_id)
  ))
  WITH CHECK (EXISTS (
    SELECT 1 FROM public.comandas c WHERE c.id = comanda_id AND public.belongs_to_estabelecimento(c.estabelecimento_id)
  ));

-- PERDAS: todos do estabelecimento
CREATE POLICY "Usuarios acessam perdas"
  ON public.perdas FOR ALL
  USING (public.belongs_to_estabelecimento(estabelecimento_id))
  WITH CHECK (public.belongs_to_estabelecimento(estabelecimento_id));

-- GASTOS FIXOS: apenas admin
CREATE POLICY "Admin acessa gastos fixos"
  ON public.gastos_fixos FOR ALL
  USING (public.belongs_to_estabelecimento(estabelecimento_id) AND public.is_admin())
  WITH CHECK (public.belongs_to_estabelecimento(estabelecimento_id) AND public.is_admin());

-- GASTOS VARIÁVEIS: apenas admin
CREATE POLICY "Admin acessa gastos variaveis"
  ON public.gastos_variaveis FOR ALL
  USING (public.belongs_to_estabelecimento(estabelecimento_id) AND public.is_admin())
  WITH CHECK (public.belongs_to_estabelecimento(estabelecimento_id) AND public.is_admin());

-- IFOOD IMPORTACOES: apenas admin
CREATE POLICY "Admin acessa ifood importacoes"
  ON public.ifood_importacoes FOR ALL
  USING (public.belongs_to_estabelecimento(estabelecimento_id) AND public.is_admin())
  WITH CHECK (public.belongs_to_estabelecimento(estabelecimento_id) AND public.is_admin());
