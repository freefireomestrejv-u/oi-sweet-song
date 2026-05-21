
-- Drop triggers first
DROP TRIGGER IF EXISTS trg_atualizar_totais_comanda_insert ON public.comanda_itens;
DROP TRIGGER IF EXISTS trg_atualizar_totais_comanda_update ON public.comanda_itens;
DROP TRIGGER IF EXISTS trg_atualizar_totais_comanda_delete ON public.comanda_itens;
DROP TRIGGER IF EXISTS trg_calcular_subtotal ON public.comanda_itens;
DROP TRIGGER IF EXISTS trg_calcular_subtotal_item ON public.comanda_itens;
DROP TRIGGER IF EXISTS trg_baixa_estoque_fechar ON public.comandas;
DROP TRIGGER IF EXISTS trg_baixa_estoque_ao_fechar_comanda ON public.comandas;

-- Now drop functions safely
DROP FUNCTION IF EXISTS public.calcular_subtotal_item() CASCADE;
DROP FUNCTION IF EXISTS public.atualizar_totais_comanda() CASCADE;
DROP FUNCTION IF EXISTS public.baixa_estoque_ao_fechar_comanda() CASCADE;
DROP FUNCTION IF EXISTS public._recalcular_comanda(uuid) CASCADE;

-- Drop RLS policies
DROP POLICY IF EXISTS "select_comanda_itens" ON public.comanda_itens;
DROP POLICY IF EXISTS "insert_comanda_itens" ON public.comanda_itens;
DROP POLICY IF EXISTS "update_comanda_itens" ON public.comanda_itens;
DROP POLICY IF EXISTS "admin_delete_comanda_itens" ON public.comanda_itens;
DROP POLICY IF EXISTS "select_comandas" ON public.comandas;
DROP POLICY IF EXISTS "insert_comandas" ON public.comandas;
DROP POLICY IF EXISTS "update_comandas" ON public.comandas;
DROP POLICY IF EXISTS "admin_delete_comandas" ON public.comandas;

-- Drop tables
DROP TABLE IF EXISTS public.comanda_itens CASCADE;
DROP TABLE IF EXISTS public.comandas CASCADE;

-- =============================================
-- Create comandas
-- =============================================
CREATE TABLE public.comandas (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  estabelecimento_id uuid NOT NULL REFERENCES public.estabelecimentos(id),
  numero integer NOT NULL,
  status text NOT NULL DEFAULT 'aberta',
  valor_total numeric(10,2) NOT NULL DEFAULT 0,
  criada_por uuid NOT NULL REFERENCES public.usuarios(id),
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  closed_at timestamp with time zone
);

CREATE UNIQUE INDEX idx_comandas_estab_numero ON public.comandas (estabelecimento_id, numero);
ALTER TABLE public.comandas ENABLE ROW LEVEL SECURITY;

-- =============================================
-- Create comanda_itens
-- =============================================
CREATE TABLE public.comanda_itens (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  comanda_id uuid NOT NULL REFERENCES public.comandas(id) ON DELETE CASCADE,
  produto_id uuid NOT NULL REFERENCES public.produtos(id),
  nome_produto text NOT NULL,
  preco_unitario numeric(10,2) NOT NULL,
  quantidade integer NOT NULL DEFAULT 1,
  subtotal numeric(10,2) NOT NULL,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

CREATE INDEX idx_comanda_itens_comanda ON public.comanda_itens (comanda_id);
ALTER TABLE public.comanda_itens ENABLE ROW LEVEL SECURITY;

-- =============================================
-- RLS: comandas
-- =============================================
CREATE POLICY "admin_select_comandas" ON public.comandas FOR SELECT TO authenticated
USING (belongs_to_estabelecimento(estabelecimento_id) AND is_admin());
CREATE POLICY "admin_insert_comandas" ON public.comandas FOR INSERT TO authenticated
WITH CHECK (belongs_to_estabelecimento(estabelecimento_id) AND is_admin());
CREATE POLICY "admin_update_comandas" ON public.comandas FOR UPDATE TO authenticated
USING (belongs_to_estabelecimento(estabelecimento_id) AND is_admin())
WITH CHECK (belongs_to_estabelecimento(estabelecimento_id) AND is_admin());
CREATE POLICY "admin_delete_comandas" ON public.comandas FOR DELETE TO authenticated
USING (belongs_to_estabelecimento(estabelecimento_id) AND is_admin());

CREATE POLICY "atendente_select_comandas" ON public.comandas FOR SELECT TO authenticated
USING (belongs_to_estabelecimento(estabelecimento_id) AND is_atendente());
CREATE POLICY "atendente_insert_comandas" ON public.comandas FOR INSERT TO authenticated
WITH CHECK (belongs_to_estabelecimento(estabelecimento_id) AND is_atendente());
CREATE POLICY "atendente_update_comandas" ON public.comandas FOR UPDATE TO authenticated
USING (belongs_to_estabelecimento(estabelecimento_id) AND is_atendente())
WITH CHECK (belongs_to_estabelecimento(estabelecimento_id) AND is_atendente());

-- =============================================
-- RLS: comanda_itens
-- =============================================
CREATE POLICY "admin_select_comanda_itens" ON public.comanda_itens FOR SELECT TO authenticated
USING (EXISTS (SELECT 1 FROM comandas c WHERE c.id = comanda_id AND belongs_to_estabelecimento(c.estabelecimento_id) AND is_admin()));
CREATE POLICY "admin_insert_comanda_itens" ON public.comanda_itens FOR INSERT TO authenticated
WITH CHECK (EXISTS (SELECT 1 FROM comandas c WHERE c.id = comanda_id AND belongs_to_estabelecimento(c.estabelecimento_id) AND is_admin()));
CREATE POLICY "admin_update_comanda_itens" ON public.comanda_itens FOR UPDATE TO authenticated
USING (EXISTS (SELECT 1 FROM comandas c WHERE c.id = comanda_id AND belongs_to_estabelecimento(c.estabelecimento_id) AND is_admin()));
CREATE POLICY "admin_delete_comanda_itens" ON public.comanda_itens FOR DELETE TO authenticated
USING (EXISTS (SELECT 1 FROM comandas c WHERE c.id = comanda_id AND belongs_to_estabelecimento(c.estabelecimento_id) AND is_admin()));

CREATE POLICY "atendente_select_comanda_itens" ON public.comanda_itens FOR SELECT TO authenticated
USING (EXISTS (SELECT 1 FROM comandas c WHERE c.id = comanda_id AND belongs_to_estabelecimento(c.estabelecimento_id) AND is_atendente()));
CREATE POLICY "atendente_insert_comanda_itens" ON public.comanda_itens FOR INSERT TO authenticated
WITH CHECK (EXISTS (SELECT 1 FROM comandas c WHERE c.id = comanda_id AND belongs_to_estabelecimento(c.estabelecimento_id) AND is_atendente()));
CREATE POLICY "atendente_update_comanda_itens" ON public.comanda_itens FOR UPDATE TO authenticated
USING (EXISTS (SELECT 1 FROM comandas c WHERE c.id = comanda_id AND belongs_to_estabelecimento(c.estabelecimento_id) AND is_atendente()));

-- =============================================
-- Triggers
-- =============================================
CREATE OR REPLACE FUNCTION public.calc_subtotal_item()
RETURNS TRIGGER LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  NEW.subtotal := NEW.preco_unitario * NEW.quantidade;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_calc_subtotal
BEFORE INSERT OR UPDATE ON public.comanda_itens
FOR EACH ROW EXECUTE FUNCTION public.calc_subtotal_item();

CREATE OR REPLACE FUNCTION public.recalc_valor_total_comanda()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  target_comanda_id uuid;
BEGIN
  target_comanda_id := COALESCE(NEW.comanda_id, OLD.comanda_id);
  UPDATE public.comandas
  SET valor_total = COALESCE((
    SELECT SUM(subtotal) FROM public.comanda_itens WHERE comanda_id = target_comanda_id
  ), 0)
  WHERE id = target_comanda_id;
  RETURN COALESCE(NEW, OLD);
END;
$$;

CREATE TRIGGER trg_recalc_valor_total
AFTER INSERT OR UPDATE OR DELETE ON public.comanda_itens
FOR EACH ROW EXECUTE FUNCTION public.recalc_valor_total_comanda();
