
-- ─── Tabela: preparos ────────────────────────────────────────────────────────
CREATE TABLE public.preparos (
  id                       uuid        NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  estabelecimento_id       uuid        NOT NULL,
  nome                     text        NOT NULL,
  rendimento_total         numeric     NOT NULL CHECK (rendimento_total > 0),
  unidade_medida           text        NOT NULL DEFAULT 'unidade',
  custo_total_calculado    numeric     NOT NULL DEFAULT 0,
  custo_unitario_calculado numeric     NOT NULL DEFAULT 0,
  criado_em                timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT preparos_estabelecimento_fkey
    FOREIGN KEY (estabelecimento_id) REFERENCES public.estabelecimentos(id)
);

ALTER TABLE public.preparos ENABLE ROW LEVEL SECURITY;

CREATE POLICY admin_select_preparos ON public.preparos
  FOR SELECT USING (belongs_to_estabelecimento(estabelecimento_id) AND is_admin());

CREATE POLICY admin_insert_preparos ON public.preparos
  FOR INSERT WITH CHECK (belongs_to_estabelecimento(estabelecimento_id) AND is_admin());

CREATE POLICY admin_update_preparos ON public.preparos
  FOR UPDATE USING (belongs_to_estabelecimento(estabelecimento_id) AND is_admin());

CREATE POLICY admin_delete_preparos ON public.preparos
  FOR DELETE USING (belongs_to_estabelecimento(estabelecimento_id) AND is_admin());

-- ─── Tabela: preparo_itens ───────────────────────────────────────────────────
CREATE TABLE public.preparo_itens (
  id                uuid    NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  preparo_id        uuid    NOT NULL,
  insumo_id         uuid    NOT NULL,
  quantidade_usada  numeric NOT NULL CHECK (quantidade_usada > 0),
  criado_em         timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT preparo_itens_preparo_fkey
    FOREIGN KEY (preparo_id) REFERENCES public.preparos(id) ON DELETE CASCADE,
  CONSTRAINT preparo_itens_insumo_fkey
    FOREIGN KEY (insumo_id) REFERENCES public.insumos(id)
);

ALTER TABLE public.preparo_itens ENABLE ROW LEVEL SECURITY;

CREATE POLICY admin_select_preparo_itens ON public.preparo_itens
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.preparos p
      WHERE p.id = preparo_itens.preparo_id
        AND belongs_to_estabelecimento(p.estabelecimento_id)
        AND is_admin()
    )
  );

CREATE POLICY admin_insert_preparo_itens ON public.preparo_itens
  FOR INSERT WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.preparos p
      WHERE p.id = preparo_itens.preparo_id
        AND belongs_to_estabelecimento(p.estabelecimento_id)
        AND is_admin()
    )
  );

CREATE POLICY admin_update_preparo_itens ON public.preparo_itens
  FOR UPDATE USING (
    EXISTS (
      SELECT 1 FROM public.preparos p
      WHERE p.id = preparo_itens.preparo_id
        AND belongs_to_estabelecimento(p.estabelecimento_id)
        AND is_admin()
    )
  );

CREATE POLICY admin_delete_preparo_itens ON public.preparo_itens
  FOR DELETE USING (
    EXISTS (
      SELECT 1 FROM public.preparos p
      WHERE p.id = preparo_itens.preparo_id
        AND belongs_to_estabelecimento(p.estabelecimento_id)
        AND is_admin()
    )
  );

-- ─── Função: recalcular custo de um preparo ──────────────────────────────────
CREATE OR REPLACE FUNCTION public.recalcular_custo_preparo(pid uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  custo_total numeric;
  rendimento  numeric;
BEGIN
  SELECT COALESCE(SUM(pi.quantidade_usada * i.custo_unitario_atual), 0)
  INTO custo_total
  FROM preparo_itens pi
  JOIN insumos i ON i.id = pi.insumo_id
  WHERE pi.preparo_id = pid;

  SELECT rendimento_total INTO rendimento FROM preparos WHERE id = pid;

  UPDATE public.preparos
  SET
    custo_total_calculado    = custo_total,
    custo_unitario_calculado = CASE WHEN rendimento > 0 THEN custo_total / rendimento ELSE 0 END
  WHERE id = pid;
END;
$$;

-- ─── Trigger: recalcular custo ao alterar preparo_itens ──────────────────────
CREATE OR REPLACE FUNCTION public.trg_recalc_custo_preparo_itens()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  target_preparo_id uuid;
BEGIN
  target_preparo_id := COALESCE(NEW.preparo_id, OLD.preparo_id);
  PERFORM public.recalcular_custo_preparo(target_preparo_id);
  RETURN COALESCE(NEW, OLD);
END;
$$;

CREATE TRIGGER trg_recalc_custo_preparo_itens_after
AFTER INSERT OR UPDATE OR DELETE ON public.preparo_itens
FOR EACH ROW
EXECUTE FUNCTION public.trg_recalc_custo_preparo_itens();

-- ─── Trigger: recalcular custo ao alterar rendimento do preparo ───────────────
CREATE OR REPLACE FUNCTION public.trg_recalc_custo_preparo_rendimento()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF OLD.rendimento_total IS DISTINCT FROM NEW.rendimento_total THEN
    PERFORM public.recalcular_custo_preparo(NEW.id);
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_recalc_custo_preparo_rendimento_after
AFTER UPDATE ON public.preparos
FOR EACH ROW
EXECUTE FUNCTION public.trg_recalc_custo_preparo_rendimento();

-- ─── Trigger: quando insumo muda de custo, recalcular preparos que o usam ────
CREATE OR REPLACE FUNCTION public.recalcular_preparos_por_insumo()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  prep RECORD;
BEGIN
  IF OLD.custo_unitario_atual IS DISTINCT FROM NEW.custo_unitario_atual THEN
    FOR prep IN
      SELECT DISTINCT preparo_id FROM public.preparo_itens WHERE insumo_id = NEW.id
    LOOP
      PERFORM public.recalcular_custo_preparo(prep.preparo_id);
    END LOOP;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_recalcular_preparos_por_insumo
AFTER UPDATE ON public.insumos
FOR EACH ROW
EXECUTE FUNCTION public.recalcular_preparos_por_insumo();
