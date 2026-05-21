
-- =============================================
-- TRIGGER: Recalcular custo dos produtos
-- quando custo_unitario_atual de insumo muda
-- =============================================

CREATE OR REPLACE FUNCTION public.recalcular_custo_produto_por_insumo()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF OLD.custo_unitario_atual IS DISTINCT FROM NEW.custo_unitario_atual THEN
    -- Recalcula preco_custo de todos os produtos em modo 'insumos' que usam este insumo
    UPDATE public.produtos p
    SET preco_custo = (
      SELECT COALESCE(SUM(pi.quantidade_usada * i.custo_unitario_atual), 0)
      FROM produto_insumos pi
      JOIN insumos i ON i.id = pi.insumo_id
      WHERE pi.produto_id = p.id
    )
    WHERE p.modo_custo = 'insumos'
      AND EXISTS (
        SELECT 1 FROM produto_insumos pi
        WHERE pi.produto_id = p.id AND pi.insumo_id = NEW.id
      );
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_recalcular_custo_produto_insumo
  AFTER UPDATE OF custo_unitario_atual ON public.insumos
  FOR EACH ROW EXECUTE FUNCTION public.recalcular_custo_produto_por_insumo();

-- =============================================
-- Também recalcular ao inserir/atualizar ficha
-- técnica (produto_insumos)
-- =============================================

CREATE OR REPLACE FUNCTION public.recalcular_custo_produto_ficha()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  pid uuid;
BEGIN
  pid := COALESCE(NEW.produto_id, OLD.produto_id);
  UPDATE public.produtos p
  SET preco_custo = (
    SELECT COALESCE(SUM(pi.quantidade_usada * i.custo_unitario_atual), 0)
    FROM produto_insumos pi
    JOIN insumos i ON i.id = pi.insumo_id
    WHERE pi.produto_id = pid
  )
  WHERE p.id = pid AND p.modo_custo = 'insumos';
  RETURN COALESCE(NEW, OLD);
END;
$$;

CREATE TRIGGER trg_recalcular_custo_ao_editar_ficha
  AFTER INSERT OR UPDATE OR DELETE ON public.produto_insumos
  FOR EACH ROW EXECUTE FUNCTION public.recalcular_custo_produto_ficha();
