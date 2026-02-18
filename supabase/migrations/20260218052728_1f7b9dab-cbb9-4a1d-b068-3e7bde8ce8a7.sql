
-- ============================================================
-- FASE 1: Sistema de Cargos + Permissões + Hierarquia Pai-Filho
-- ============================================================

-- 1. Tabela de cargos (roles criados pelo dono do estabelecimento)
CREATE TABLE public.cargos (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  estabelecimento_id uuid NOT NULL REFERENCES public.estabelecimentos(id) ON DELETE CASCADE,
  nome text NOT NULL,
  descricao text,
  criado_em timestamp with time zone NOT NULL DEFAULT now(),
  atualizado_em timestamp with time zone NOT NULL DEFAULT now()
);

ALTER TABLE public.cargos ENABLE ROW LEVEL SECURITY;

-- 2. Tabela de permissões por cargo
CREATE TABLE public.permissoes_cargo (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  cargo_id uuid NOT NULL REFERENCES public.cargos(id) ON DELETE CASCADE,
  modulo text NOT NULL,        -- ex: 'comandas', 'cardapio', 'caixa', 'estoque', 'financeiro', 'relatorios', 'producao'
  permissao text NOT NULL,     -- ex: 'visualizar', 'criar', 'editar', 'excluir', 'fechar', 'cancelar_item', 'desconto', etc.
  concedida boolean NOT NULL DEFAULT false,
  criado_em timestamp with time zone NOT NULL DEFAULT now(),
  UNIQUE(cargo_id, modulo, permissao)
);

ALTER TABLE public.permissoes_cargo ENABLE ROW LEVEL SECURITY;

-- 3. Tabela de sobrescrita individual de permissões por usuário
CREATE TABLE public.permissoes_usuario (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  usuario_id uuid NOT NULL REFERENCES public.usuarios(id) ON DELETE CASCADE,
  modulo text NOT NULL,
  permissao text NOT NULL,
  concedida boolean NOT NULL DEFAULT false,   -- sobrescreve a permissão do cargo
  criado_em timestamp with time zone NOT NULL DEFAULT now(),
  UNIQUE(usuario_id, modulo, permissao)
);

ALTER TABLE public.permissoes_usuario ENABLE ROW LEVEL SECURITY;

-- 4. Adicionar cargo_id à tabela de usuários
ALTER TABLE public.usuarios 
  ADD COLUMN IF NOT EXISTS cargo_id uuid REFERENCES public.cargos(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS tipo_conta text NOT NULL DEFAULT 'funcionario' CHECK (tipo_conta IN ('dono', 'funcionario'));

-- Usuários existentes do tipo 'admin' são donos
UPDATE public.usuarios SET tipo_conta = 'dono' WHERE tipo = 'admin';
UPDATE public.usuarios SET tipo_conta = 'funcionario' WHERE tipo != 'admin';

-- 5. Trigger para atualizar atualizado_em nos cargos
CREATE OR REPLACE FUNCTION public.update_cargos_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.atualizado_em = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = public;

CREATE TRIGGER update_cargos_atualizado_em
BEFORE UPDATE ON public.cargos
FOR EACH ROW
EXECUTE FUNCTION public.update_cargos_updated_at();

-- ============================================================
-- RLS POLICIES: cargos
-- ============================================================
-- Somente admin (dono) do estabelecimento pode gerenciar cargos
CREATE POLICY "dono_select_cargos" ON public.cargos
  FOR SELECT USING (belongs_to_estabelecimento(estabelecimento_id) AND is_admin());

CREATE POLICY "dono_insert_cargos" ON public.cargos
  FOR INSERT WITH CHECK (belongs_to_estabelecimento(estabelecimento_id) AND is_admin());

CREATE POLICY "dono_update_cargos" ON public.cargos
  FOR UPDATE USING (belongs_to_estabelecimento(estabelecimento_id) AND is_admin());

CREATE POLICY "dono_delete_cargos" ON public.cargos
  FOR DELETE USING (belongs_to_estabelecimento(estabelecimento_id) AND is_admin());

-- Funcionários podem ler o próprio cargo
CREATE POLICY "funcionario_select_proprio_cargo" ON public.cargos
  FOR SELECT USING (
    belongs_to_estabelecimento(estabelecimento_id)
    AND EXISTS (
      SELECT 1 FROM public.usuarios u
      WHERE u.auth_user_id = auth.uid()
        AND u.cargo_id = cargos.id
    )
  );

-- ============================================================
-- RLS POLICIES: permissoes_cargo
-- ============================================================
CREATE POLICY "dono_select_permissoes_cargo" ON public.permissoes_cargo
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.cargos c
      WHERE c.id = permissoes_cargo.cargo_id
        AND belongs_to_estabelecimento(c.estabelecimento_id)
        AND is_admin()
    )
  );

CREATE POLICY "dono_insert_permissoes_cargo" ON public.permissoes_cargo
  FOR INSERT WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.cargos c
      WHERE c.id = permissoes_cargo.cargo_id
        AND belongs_to_estabelecimento(c.estabelecimento_id)
        AND is_admin()
    )
  );

CREATE POLICY "dono_update_permissoes_cargo" ON public.permissoes_cargo
  FOR UPDATE USING (
    EXISTS (
      SELECT 1 FROM public.cargos c
      WHERE c.id = permissoes_cargo.cargo_id
        AND belongs_to_estabelecimento(c.estabelecimento_id)
        AND is_admin()
    )
  );

CREATE POLICY "dono_delete_permissoes_cargo" ON public.permissoes_cargo
  FOR DELETE USING (
    EXISTS (
      SELECT 1 FROM public.cargos c
      WHERE c.id = permissoes_cargo.cargo_id
        AND belongs_to_estabelecimento(c.estabelecimento_id)
        AND is_admin()
    )
  );

-- Funcionários podem ler permissões do próprio cargo
CREATE POLICY "funcionario_select_permissoes_proprio_cargo" ON public.permissoes_cargo
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.usuarios u
      JOIN public.cargos c ON c.id = u.cargo_id
      WHERE u.auth_user_id = auth.uid()
        AND u.cargo_id = permissoes_cargo.cargo_id
        AND belongs_to_estabelecimento(c.estabelecimento_id)
    )
  );

-- ============================================================
-- RLS POLICIES: permissoes_usuario
-- ============================================================
CREATE POLICY "dono_select_permissoes_usuario" ON public.permissoes_usuario
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.usuarios u
      WHERE u.id = permissoes_usuario.usuario_id
        AND belongs_to_estabelecimento(u.estabelecimento_id)
        AND is_admin()
    )
  );

CREATE POLICY "dono_insert_permissoes_usuario" ON public.permissoes_usuario
  FOR INSERT WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.usuarios u
      WHERE u.id = permissoes_usuario.usuario_id
        AND belongs_to_estabelecimento(u.estabelecimento_id)
        AND is_admin()
    )
  );

CREATE POLICY "dono_update_permissoes_usuario" ON public.permissoes_usuario
  FOR UPDATE USING (
    EXISTS (
      SELECT 1 FROM public.usuarios u
      WHERE u.id = permissoes_usuario.usuario_id
        AND belongs_to_estabelecimento(u.estabelecimento_id)
        AND is_admin()
    )
  );

CREATE POLICY "dono_delete_permissoes_usuario" ON public.permissoes_usuario
  FOR DELETE USING (
    EXISTS (
      SELECT 1 FROM public.usuarios u
      WHERE u.id = permissoes_usuario.usuario_id
        AND belongs_to_estabelecimento(u.estabelecimento_id)
        AND is_admin()
    )
  );

-- Usuário pode ler suas próprias sobrescritas
CREATE POLICY "self_select_permissoes_usuario" ON public.permissoes_usuario
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.usuarios u
      WHERE u.id = permissoes_usuario.usuario_id
        AND u.auth_user_id = auth.uid()
    )
  );

-- ============================================================
-- RLS para tabela usuarios: adicionar políticas para atendentes/balconistas
-- verem outros usuários do mesmo estabelecimento
-- ============================================================
-- Permitir que funcionários leiam outros usuários do mesmo estabelecimento (para exibir nomes, etc.)
CREATE POLICY "funcionario_select_usuarios_estabelecimento" ON public.usuarios
  FOR SELECT USING (
    belongs_to_estabelecimento(estabelecimento_id)
    AND (is_atendente() OR is_balconista())
  );

-- ============================================================
-- FUNÇÃO: Calcular permissões finais de um usuário
-- (cargo + sobrescrita individual)
-- ============================================================
CREATE OR REPLACE FUNCTION public.get_permissoes_usuario(p_usuario_id uuid)
RETURNS TABLE(modulo text, permissao text, concedida boolean)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  -- Começa com permissões do cargo
  SELECT 
    pc.modulo,
    pc.permissao,
    -- sobrescrita individual tem prioridade
    COALESCE(
      (SELECT pu.concedida 
       FROM permissoes_usuario pu 
       WHERE pu.usuario_id = p_usuario_id 
         AND pu.modulo = pc.modulo 
         AND pu.permissao = pc.permissao
       LIMIT 1),
      pc.concedida
    ) as concedida
  FROM permissoes_cargo pc
  JOIN usuarios u ON u.cargo_id = pc.cargo_id
  WHERE u.id = p_usuario_id
  
  UNION
  
  -- Adiciona sobrescritas individuais que não estão no cargo
  SELECT 
    pu.modulo,
    pu.permissao,
    pu.concedida
  FROM permissoes_usuario pu
  JOIN usuarios u ON u.id = pu.usuario_id
  LEFT JOIN permissoes_cargo pc ON pc.cargo_id = u.cargo_id 
    AND pc.modulo = pu.modulo 
    AND pc.permissao = pu.permissao
  WHERE pu.usuario_id = p_usuario_id
    AND pc.id IS NULL;  -- apenas as que não vieram do cargo
$$;

-- ============================================================
-- RLS na tabela usuarios: o dono pode gerenciar todos os usuários do estabelecimento
-- ============================================================
-- Política já existe para admin (admin_select, admin_insert, etc.)
-- Adicionar políticas de INSERT/UPDATE para o dono criar funcionários
CREATE POLICY "dono_insert_usuarios" ON public.usuarios
  FOR INSERT WITH CHECK (
    belongs_to_estabelecimento(estabelecimento_id) AND is_admin()
  );

CREATE POLICY "dono_update_usuarios" ON public.usuarios
  FOR UPDATE USING (
    belongs_to_estabelecimento(estabelecimento_id) AND is_admin()
  );

CREATE POLICY "dono_delete_usuarios" ON public.usuarios
  FOR DELETE USING (
    belongs_to_estabelecimento(estabelecimento_id) AND is_admin()
    AND auth_user_id != auth.uid()  -- dono não pode excluir a si mesmo
  );
