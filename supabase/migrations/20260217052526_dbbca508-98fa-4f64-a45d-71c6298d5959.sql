
-- =============================================
-- 1. DROPAR TODAS AS POLICIES EXISTENTES
-- =============================================
DROP POLICY IF EXISTS "Usuarios veem seu estabelecimento" ON public.estabelecimentos;
DROP POLICY IF EXISTS "Admins atualizam seu estabelecimento" ON public.estabelecimentos;
DROP POLICY IF EXISTS "Usuarios veem colegas" ON public.usuarios;
DROP POLICY IF EXISTS "Admins gerenciam usuarios" ON public.usuarios;
DROP POLICY IF EXISTS "Admins atualizam usuarios" ON public.usuarios;
DROP POLICY IF EXISTS "Admins removem usuarios" ON public.usuarios;
DROP POLICY IF EXISTS "Admin acessa config financeira" ON public.configuracoes_financeiras;
DROP POLICY IF EXISTS "Usuarios acessam produtos" ON public.produtos;
DROP POLICY IF EXISTS "Usuarios veem estoque" ON public.estoque;
DROP POLICY IF EXISTS "Usuarios atualizam estoque" ON public.estoque;
DROP POLICY IF EXISTS "Usuarios acessam movimentacoes" ON public.movimentacoes_estoque;
DROP POLICY IF EXISTS "Usuarios criam movimentacoes" ON public.movimentacoes_estoque;
DROP POLICY IF EXISTS "Usuarios acessam comandas" ON public.comandas;
DROP POLICY IF EXISTS "Usuarios acessam itens comanda" ON public.comanda_itens;
DROP POLICY IF EXISTS "Usuarios acessam perdas" ON public.perdas;
DROP POLICY IF EXISTS "Admin acessa gastos fixos" ON public.gastos_fixos;
DROP POLICY IF EXISTS "Admin acessa gastos variaveis" ON public.gastos_variaveis;
DROP POLICY IF EXISTS "Admin acessa ifood importacoes" ON public.ifood_importacoes;

-- =============================================
-- 2. HELPER: verificar se é atendente ativo
-- =============================================
CREATE OR REPLACE FUNCTION public.is_atendente()
RETURNS BOOLEAN AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.usuarios
    WHERE auth_user_id = auth.uid() AND tipo = 'atendente' AND ativo = true
  );
$$ LANGUAGE sql SECURITY DEFINER STABLE SET search_path = public;

-- =============================================
-- 3. ESTABELECIMENTOS
-- =============================================
CREATE POLICY "select_estabelecimento"
  ON public.estabelecimentos FOR SELECT TO authenticated
  USING (public.belongs_to_estabelecimento(id));

CREATE POLICY "admin_update_estabelecimento"
  ON public.estabelecimentos FOR UPDATE TO authenticated
  USING (public.belongs_to_estabelecimento(id) AND public.is_admin());

CREATE POLICY "admin_insert_estabelecimento"
  ON public.estabelecimentos FOR INSERT TO authenticated
  WITH CHECK (public.is_admin());

CREATE POLICY "admin_delete_estabelecimento"
  ON public.estabelecimentos FOR DELETE TO authenticated
  USING (public.belongs_to_estabelecimento(id) AND public.is_admin());

-- =============================================
-- 4. USUARIOS
-- =============================================
-- Admin: CRUD completo no seu estabelecimento
CREATE POLICY "admin_select_usuarios"
  ON public.usuarios FOR SELECT TO authenticated
  USING (
    (estabelecimento_id = public.get_user_estabelecimento_id() AND public.is_admin())
    OR (auth_user_id = auth.uid())
  );

CREATE POLICY "admin_insert_usuarios"
  ON public.usuarios FOR INSERT TO authenticated
  WITH CHECK (estabelecimento_id = public.get_user_estabelecimento_id() AND public.is_admin());

CREATE POLICY "admin_update_usuarios"
  ON public.usuarios FOR UPDATE TO authenticated
  USING (
    (estabelecimento_id = public.get_user_estabelecimento_id() AND public.is_admin())
    OR (auth_user_id = auth.uid())
  );

CREATE POLICY "admin_delete_usuarios"
  ON public.usuarios FOR DELETE TO authenticated
  USING (estabelecimento_id = public.get_user_estabelecimento_id() AND public.is_admin());

-- =============================================
-- 5. PRODUTOS (admin: CRUD, atendente: SELECT)
-- =============================================
CREATE POLICY "select_produtos"
  ON public.produtos FOR SELECT TO authenticated
  USING (public.belongs_to_estabelecimento(estabelecimento_id));

CREATE POLICY "admin_insert_produtos"
  ON public.produtos FOR INSERT TO authenticated
  WITH CHECK (public.belongs_to_estabelecimento(estabelecimento_id) AND public.is_admin());

CREATE POLICY "admin_update_produtos"
  ON public.produtos FOR UPDATE TO authenticated
  USING (public.belongs_to_estabelecimento(estabelecimento_id) AND public.is_admin());

CREATE POLICY "admin_delete_produtos"
  ON public.produtos FOR DELETE TO authenticated
  USING (public.belongs_to_estabelecimento(estabelecimento_id) AND public.is_admin());

-- =============================================
-- 6. ESTOQUE (admin: SELECT/UPDATE, atendente: SELECT)
-- =============================================
CREATE POLICY "select_estoque"
  ON public.estoque FOR SELECT TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.produtos p
    WHERE p.id = produto_id AND public.belongs_to_estabelecimento(p.estabelecimento_id)
  ));

CREATE POLICY "admin_update_estoque"
  ON public.estoque FOR UPDATE TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.produtos p
    WHERE p.id = produto_id AND public.belongs_to_estabelecimento(p.estabelecimento_id)
  ) AND public.is_admin());

-- =============================================
-- 7. MOVIMENTACOES_ESTOQUE (admin: SELECT/INSERT, atendente: nenhum direto)
-- =============================================
CREATE POLICY "admin_select_movimentacoes"
  ON public.movimentacoes_estoque FOR SELECT TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.produtos p
    WHERE p.id = produto_id AND public.belongs_to_estabelecimento(p.estabelecimento_id)
  ) AND public.is_admin());

CREATE POLICY "admin_insert_movimentacoes"
  ON public.movimentacoes_estoque FOR INSERT TO authenticated
  WITH CHECK (EXISTS (
    SELECT 1 FROM public.produtos p
    WHERE p.id = produto_id AND public.belongs_to_estabelecimento(p.estabelecimento_id)
  ) AND public.is_admin());

-- =============================================
-- 8. COMANDAS (admin: CRUD, atendente: SELECT/INSERT/UPDATE)
-- =============================================
CREATE POLICY "select_comandas"
  ON public.comandas FOR SELECT TO authenticated
  USING (public.belongs_to_estabelecimento(estabelecimento_id));

CREATE POLICY "insert_comandas"
  ON public.comandas FOR INSERT TO authenticated
  WITH CHECK (public.belongs_to_estabelecimento(estabelecimento_id));

CREATE POLICY "update_comandas"
  ON public.comandas FOR UPDATE TO authenticated
  USING (public.belongs_to_estabelecimento(estabelecimento_id));

CREATE POLICY "admin_delete_comandas"
  ON public.comandas FOR DELETE TO authenticated
  USING (public.belongs_to_estabelecimento(estabelecimento_id) AND public.is_admin());

-- =============================================
-- 9. COMANDA_ITENS (admin: CRUD, atendente: SELECT/INSERT/UPDATE)
-- =============================================
CREATE POLICY "select_comanda_itens"
  ON public.comanda_itens FOR SELECT TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.comandas c
    WHERE c.id = comanda_id AND public.belongs_to_estabelecimento(c.estabelecimento_id)
  ));

CREATE POLICY "insert_comanda_itens"
  ON public.comanda_itens FOR INSERT TO authenticated
  WITH CHECK (EXISTS (
    SELECT 1 FROM public.comandas c
    WHERE c.id = comanda_id AND public.belongs_to_estabelecimento(c.estabelecimento_id)
  ));

CREATE POLICY "update_comanda_itens"
  ON public.comanda_itens FOR UPDATE TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.comandas c
    WHERE c.id = comanda_id AND public.belongs_to_estabelecimento(c.estabelecimento_id)
  ));

CREATE POLICY "admin_delete_comanda_itens"
  ON public.comanda_itens FOR DELETE TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.comandas c
    WHERE c.id = comanda_id AND public.belongs_to_estabelecimento(c.estabelecimento_id)
  ) AND public.is_admin());

-- =============================================
-- 10. PERDAS (admin only)
-- =============================================
CREATE POLICY "admin_select_perdas"
  ON public.perdas FOR SELECT TO authenticated
  USING (public.belongs_to_estabelecimento(estabelecimento_id) AND public.is_admin());

CREATE POLICY "admin_insert_perdas"
  ON public.perdas FOR INSERT TO authenticated
  WITH CHECK (public.belongs_to_estabelecimento(estabelecimento_id) AND public.is_admin());

CREATE POLICY "admin_update_perdas"
  ON public.perdas FOR UPDATE TO authenticated
  USING (public.belongs_to_estabelecimento(estabelecimento_id) AND public.is_admin());

CREATE POLICY "admin_delete_perdas"
  ON public.perdas FOR DELETE TO authenticated
  USING (public.belongs_to_estabelecimento(estabelecimento_id) AND public.is_admin());

-- =============================================
-- 11. GASTOS_FIXOS (admin only)
-- =============================================
CREATE POLICY "admin_select_gastos_fixos"
  ON public.gastos_fixos FOR SELECT TO authenticated
  USING (public.belongs_to_estabelecimento(estabelecimento_id) AND public.is_admin());

CREATE POLICY "admin_insert_gastos_fixos"
  ON public.gastos_fixos FOR INSERT TO authenticated
  WITH CHECK (public.belongs_to_estabelecimento(estabelecimento_id) AND public.is_admin());

CREATE POLICY "admin_update_gastos_fixos"
  ON public.gastos_fixos FOR UPDATE TO authenticated
  USING (public.belongs_to_estabelecimento(estabelecimento_id) AND public.is_admin());

CREATE POLICY "admin_delete_gastos_fixos"
  ON public.gastos_fixos FOR DELETE TO authenticated
  USING (public.belongs_to_estabelecimento(estabelecimento_id) AND public.is_admin());

-- =============================================
-- 12. GASTOS_VARIAVEIS (admin only)
-- =============================================
CREATE POLICY "admin_select_gastos_variaveis"
  ON public.gastos_variaveis FOR SELECT TO authenticated
  USING (public.belongs_to_estabelecimento(estabelecimento_id) AND public.is_admin());

CREATE POLICY "admin_insert_gastos_variaveis"
  ON public.gastos_variaveis FOR INSERT TO authenticated
  WITH CHECK (public.belongs_to_estabelecimento(estabelecimento_id) AND public.is_admin());

CREATE POLICY "admin_update_gastos_variaveis"
  ON public.gastos_variaveis FOR UPDATE TO authenticated
  USING (public.belongs_to_estabelecimento(estabelecimento_id) AND public.is_admin());

CREATE POLICY "admin_delete_gastos_variaveis"
  ON public.gastos_variaveis FOR DELETE TO authenticated
  USING (public.belongs_to_estabelecimento(estabelecimento_id) AND public.is_admin());

-- =============================================
-- 13. IFOOD_IMPORTACOES (admin only)
-- =============================================
CREATE POLICY "admin_select_ifood"
  ON public.ifood_importacoes FOR SELECT TO authenticated
  USING (public.belongs_to_estabelecimento(estabelecimento_id) AND public.is_admin());

CREATE POLICY "admin_insert_ifood"
  ON public.ifood_importacoes FOR INSERT TO authenticated
  WITH CHECK (public.belongs_to_estabelecimento(estabelecimento_id) AND public.is_admin());

CREATE POLICY "admin_update_ifood"
  ON public.ifood_importacoes FOR UPDATE TO authenticated
  USING (public.belongs_to_estabelecimento(estabelecimento_id) AND public.is_admin());

CREATE POLICY "admin_delete_ifood"
  ON public.ifood_importacoes FOR DELETE TO authenticated
  USING (public.belongs_to_estabelecimento(estabelecimento_id) AND public.is_admin());

-- =============================================
-- 14. CONFIGURACOES_FINANCEIRAS (admin only)
-- =============================================
CREATE POLICY "admin_select_config_fin"
  ON public.configuracoes_financeiras FOR SELECT TO authenticated
  USING (public.belongs_to_estabelecimento(estabelecimento_id) AND public.is_admin());

CREATE POLICY "admin_insert_config_fin"
  ON public.configuracoes_financeiras FOR INSERT TO authenticated
  WITH CHECK (public.belongs_to_estabelecimento(estabelecimento_id) AND public.is_admin());

CREATE POLICY "admin_update_config_fin"
  ON public.configuracoes_financeiras FOR UPDATE TO authenticated
  USING (public.belongs_to_estabelecimento(estabelecimento_id) AND public.is_admin());

CREATE POLICY "admin_delete_config_fin"
  ON public.configuracoes_financeiras FOR DELETE TO authenticated
  USING (public.belongs_to_estabelecimento(estabelecimento_id) AND public.is_admin());
