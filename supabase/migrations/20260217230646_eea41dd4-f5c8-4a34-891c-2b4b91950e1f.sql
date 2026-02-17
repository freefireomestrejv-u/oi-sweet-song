-- Tabela para vincular preparos como ingredientes de produtos
CREATE TABLE IF NOT EXISTS public.produto_preparos (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  produto_id uuid NOT NULL,
  preparo_id uuid NOT NULL,
  quantidade_usada numeric NOT NULL,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT produto_preparos_produto_id_fkey
    FOREIGN KEY (produto_id) REFERENCES public.produtos(id) ON DELETE CASCADE,
  CONSTRAINT produto_preparos_preparo_id_fkey
    FOREIGN KEY (preparo_id) REFERENCES public.preparos(id) ON DELETE RESTRICT,
  CONSTRAINT produto_preparos_unique UNIQUE (produto_id, preparo_id)
);

ALTER TABLE public.produto_preparos ENABLE ROW LEVEL SECURITY;

CREATE POLICY "admin_select_produto_preparos"
  ON public.produto_preparos FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.produtos p
      WHERE p.id = produto_preparos.produto_id
        AND belongs_to_estabelecimento(p.estabelecimento_id)
    ) AND is_admin()
  );

CREATE POLICY "admin_insert_produto_preparos"
  ON public.produto_preparos FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.produtos p
      WHERE p.id = produto_preparos.produto_id
        AND belongs_to_estabelecimento(p.estabelecimento_id)
    ) AND is_admin()
  );

CREATE POLICY "admin_update_produto_preparos"
  ON public.produto_preparos FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM public.produtos p
      WHERE p.id = produto_preparos.produto_id
        AND belongs_to_estabelecimento(p.estabelecimento_id)
    ) AND is_admin()
  );

CREATE POLICY "admin_delete_produto_preparos"
  ON public.produto_preparos FOR DELETE
  USING (
    EXISTS (
      SELECT 1 FROM public.produtos p
      WHERE p.id = produto_preparos.produto_id
        AND belongs_to_estabelecimento(p.estabelecimento_id)
    ) AND is_admin()
  );

-- Função para recalcular custo de produto quando custo de preparo muda
CREATE OR REPLACE FUNCTION public.recalcular_custo_produto_por_preparo()
  RETURNS trigger
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path TO 'public'
AS $$
BEGIN
  IF OLD.custo_unitario_calculado IS DISTINCT FROM NEW.custo_unitario_calculado THEN
    UPDATE public.produtos p
    SET preco_custo = (
      -- custo via insumos diretos
      SELECT COALESCE(SUM(pi.quantidade_usada * i.custo_unitario_atual), 0)
      FROM produto_insumos pi
      JOIN insumos i ON i.id = pi.insumo_id
      WHERE pi.produto_id = p.id
    ) + (
      -- custo via preparos
      SELECT COALESCE(SUM(pp.quantidade_usada * pr.custo_unitario_calculado), 0)
      FROM produto_preparos pp
      JOIN preparos pr ON pr.id = pp.preparo_id
      WHERE pp.produto_id = p.id
    )
    WHERE p.modo_custo = 'insumos'
      AND EXISTS (
        SELECT 1 FROM produto_preparos pp
        WHERE pp.produto_id = p.id AND pp.preparo_id = NEW.id
      );
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_recalc_custo_produto_por_preparo
  AFTER UPDATE ON public.preparos
  FOR EACH ROW
  EXECUTE FUNCTION public.recalcular_custo_produto_por_preparo();
