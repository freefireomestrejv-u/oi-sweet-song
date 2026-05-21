
-- =============================================
-- PARTE 1: Fix RLS policies on produtos table
-- Make them PERMISSIVE (current ones are RESTRICTIVE which blocks all access)
-- =============================================

-- Drop existing restrictive policies
DROP POLICY IF EXISTS "select_produtos" ON public.produtos;
DROP POLICY IF EXISTS "admin_insert_produtos" ON public.produtos;
DROP POLICY IF EXISTS "admin_update_produtos" ON public.produtos;
DROP POLICY IF EXISTS "admin_delete_produtos" ON public.produtos;
DROP POLICY IF EXISTS "atendente_select_produtos" ON public.produtos;

-- Admin: full CRUD within their estabelecimento
CREATE POLICY "admin_select_produtos"
ON public.produtos FOR SELECT
TO authenticated
USING (belongs_to_estabelecimento(estabelecimento_id) AND is_admin());

CREATE POLICY "admin_insert_produtos"
ON public.produtos FOR INSERT
TO authenticated
WITH CHECK (belongs_to_estabelecimento(estabelecimento_id) AND is_admin());

CREATE POLICY "admin_update_produtos"
ON public.produtos FOR UPDATE
TO authenticated
USING (belongs_to_estabelecimento(estabelecimento_id) AND is_admin())
WITH CHECK (belongs_to_estabelecimento(estabelecimento_id) AND is_admin());

CREATE POLICY "admin_delete_produtos"
ON public.produtos FOR DELETE
TO authenticated
USING (belongs_to_estabelecimento(estabelecimento_id) AND is_admin());

-- Atendente: SELECT only active products in their estabelecimento
CREATE POLICY "atendente_select_produtos"
ON public.produtos FOR SELECT
TO authenticated
USING (belongs_to_estabelecimento(estabelecimento_id) AND is_atendente() AND ativo = true);

-- =============================================
-- Also fix categorias policies (same RESTRICTIVE issue)
-- =============================================
DROP POLICY IF EXISTS "admin_select_categorias" ON public.categorias;
DROP POLICY IF EXISTS "admin_insert_categorias" ON public.categorias;
DROP POLICY IF EXISTS "admin_update_categorias" ON public.categorias;
DROP POLICY IF EXISTS "admin_delete_categorias" ON public.categorias;
DROP POLICY IF EXISTS "atendente_select_categorias" ON public.categorias;

CREATE POLICY "admin_select_categorias"
ON public.categorias FOR SELECT
TO authenticated
USING (belongs_to_estabelecimento(estabelecimento_id) AND is_admin());

CREATE POLICY "admin_insert_categorias"
ON public.categorias FOR INSERT
TO authenticated
WITH CHECK (belongs_to_estabelecimento(estabelecimento_id) AND is_admin());

CREATE POLICY "admin_update_categorias"
ON public.categorias FOR UPDATE
TO authenticated
USING (belongs_to_estabelecimento(estabelecimento_id) AND is_admin())
WITH CHECK (belongs_to_estabelecimento(estabelecimento_id) AND is_admin());

CREATE POLICY "admin_delete_categorias"
ON public.categorias FOR DELETE
TO authenticated
USING (belongs_to_estabelecimento(estabelecimento_id) AND is_admin());

CREATE POLICY "atendente_select_categorias"
ON public.categorias FOR SELECT
TO authenticated
USING (belongs_to_estabelecimento(estabelecimento_id) AND is_atendente() AND ativo = true);

-- =============================================
-- PARTE 2: Auto ordem_exibicao triggers
-- =============================================

-- Auto-set ordem_exibicao for new categorias
CREATE OR REPLACE FUNCTION public.auto_ordem_categoria()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NEW.ordem_exibicao IS NULL OR NEW.ordem_exibicao = 0 THEN
    SELECT COALESCE(MAX(ordem_exibicao), 0) + 1
    INTO NEW.ordem_exibicao
    FROM public.categorias
    WHERE estabelecimento_id = NEW.estabelecimento_id;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_auto_ordem_categoria ON public.categorias;
CREATE TRIGGER trg_auto_ordem_categoria
BEFORE INSERT ON public.categorias
FOR EACH ROW
EXECUTE FUNCTION public.auto_ordem_categoria();

-- Auto-set ordem_exibicao for new produtos
CREATE OR REPLACE FUNCTION public.auto_ordem_produto()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NEW.ordem_exibicao IS NULL OR NEW.ordem_exibicao = 0 THEN
    SELECT COALESCE(MAX(ordem_exibicao), 0) + 1
    INTO NEW.ordem_exibicao
    FROM public.produtos
    WHERE categoria_id = NEW.categoria_id;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_auto_ordem_produto ON public.produtos;
CREATE TRIGGER trg_auto_ordem_produto
BEFORE INSERT ON public.produtos
FOR EACH ROW
EXECUTE FUNCTION public.auto_ordem_produto();
