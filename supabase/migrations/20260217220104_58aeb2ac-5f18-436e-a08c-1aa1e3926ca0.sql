
-- =============================================
-- MÓDULO DE INSUMOS — CUSTO DINÂMICO HÍBRIDO
-- =============================================

-- 1. Tabela de insumos (ingredientes/matérias-primas)
CREATE TABLE public.insumos (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  estabelecimento_id uuid NOT NULL REFERENCES public.estabelecimentos(id) ON DELETE CASCADE,
  nome text NOT NULL,
  unidade_medida text NOT NULL DEFAULT 'unidade', -- g, kg, ml, litro, unidade
  custo_unitario_atual numeric NOT NULL DEFAULT 0, -- custo por unidade_medida
  estoque_atual numeric NOT NULL DEFAULT 0,
  estoque_minimo numeric NOT NULL DEFAULT 0,
  controla_estoque boolean NOT NULL DEFAULT true,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);

-- 2. Histórico de compras de insumos
CREATE TABLE public.compras_insumos (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  insumo_id uuid NOT NULL REFERENCES public.insumos(id) ON DELETE CASCADE,
  estabelecimento_id uuid NOT NULL REFERENCES public.estabelecimentos(id) ON DELETE CASCADE,
  quantidade_por_unidade_compra numeric NOT NULL, -- ex: 5 (kg por saco)
  valor_pago_por_unidade_compra numeric NOT NULL, -- ex: 25.00 (R$ por saco)
  quantidade_comprada numeric NOT NULL DEFAULT 1, -- ex: 2 (sacos)
  custo_unitario_calculado numeric NOT NULL, -- valor_pago / quantidade_por_unidade
  estoque_adicionado numeric NOT NULL, -- quantidade_por_unidade * quantidade_comprada
  usuario_id uuid REFERENCES public.usuarios(id),
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

-- 3. Ficha técnica: insumos por produto
CREATE TABLE public.produto_insumos (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  produto_id uuid NOT NULL REFERENCES public.produtos(id) ON DELETE CASCADE,
  insumo_id uuid NOT NULL REFERENCES public.insumos(id) ON DELETE CASCADE,
  quantidade_usada numeric NOT NULL, -- quantidade do insumo por unidade do produto
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  UNIQUE(produto_id, insumo_id)
);

-- 4. Adicionar coluna modo_custo na tabela produtos
ALTER TABLE public.produtos
  ADD COLUMN IF NOT EXISTS modo_custo text NOT NULL DEFAULT 'manual'; -- 'manual' | 'insumos'

-- =============================================
-- RLS
-- =============================================

ALTER TABLE public.insumos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.compras_insumos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.produto_insumos ENABLE ROW LEVEL SECURITY;

-- insumos: admin CRUD
CREATE POLICY "admin_select_insumos" ON public.insumos FOR SELECT USING (belongs_to_estabelecimento(estabelecimento_id) AND is_admin());
CREATE POLICY "admin_insert_insumos" ON public.insumos FOR INSERT WITH CHECK (belongs_to_estabelecimento(estabelecimento_id) AND is_admin());
CREATE POLICY "admin_update_insumos" ON public.insumos FOR UPDATE USING (belongs_to_estabelecimento(estabelecimento_id) AND is_admin());
CREATE POLICY "admin_delete_insumos" ON public.insumos FOR DELETE USING (belongs_to_estabelecimento(estabelecimento_id) AND is_admin());

-- compras_insumos: admin CRUD
CREATE POLICY "admin_select_compras_insumos" ON public.compras_insumos FOR SELECT USING (belongs_to_estabelecimento(estabelecimento_id) AND is_admin());
CREATE POLICY "admin_insert_compras_insumos" ON public.compras_insumos FOR INSERT WITH CHECK (belongs_to_estabelecimento(estabelecimento_id) AND is_admin());

-- produto_insumos: admin CRUD, atendente select
CREATE POLICY "admin_select_produto_insumos" ON public.produto_insumos FOR SELECT USING (
  EXISTS (SELECT 1 FROM public.produtos p WHERE p.id = produto_insumos.produto_id AND belongs_to_estabelecimento(p.estabelecimento_id)) AND is_admin()
);
CREATE POLICY "admin_insert_produto_insumos" ON public.produto_insumos FOR INSERT WITH CHECK (
  EXISTS (SELECT 1 FROM public.produtos p WHERE p.id = produto_insumos.produto_id AND belongs_to_estabelecimento(p.estabelecimento_id)) AND is_admin()
);
CREATE POLICY "admin_update_produto_insumos" ON public.produto_insumos FOR UPDATE USING (
  EXISTS (SELECT 1 FROM public.produtos p WHERE p.id = produto_insumos.produto_id AND belongs_to_estabelecimento(p.estabelecimento_id)) AND is_admin()
);
CREATE POLICY "admin_delete_produto_insumos" ON public.produto_insumos FOR DELETE USING (
  EXISTS (SELECT 1 FROM public.produtos p WHERE p.id = produto_insumos.produto_id AND belongs_to_estabelecimento(p.estabelecimento_id)) AND is_admin()
);

-- =============================================
-- TRIGGER: updated_at em insumos
-- =============================================
CREATE OR REPLACE FUNCTION public.update_insumos_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_insumos_updated_at
  BEFORE UPDATE ON public.insumos
  FOR EACH ROW EXECUTE FUNCTION public.update_insumos_updated_at();

-- =============================================
-- TRIGGER: Débito de insumos ao fechar comanda
-- =============================================
CREATE OR REPLACE FUNCTION public.debitar_insumos_comanda()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  item RECORD;
  ingrediente RECORD;
  estoque_disp numeric;
BEGIN
  IF NEW.status = 'fechada' AND OLD.status != 'fechada' THEN
    -- Para cada item da comanda
    FOR item IN
      SELECT ci.produto_id, ci.quantidade
      FROM comanda_itens ci
      WHERE ci.comanda_id = NEW.id
    LOOP
      -- Para cada insumo do produto (ficha técnica)
      FOR ingrediente IN
        SELECT pi.insumo_id, pi.quantidade_usada, i.nome, i.estoque_atual, i.controla_estoque
        FROM produto_insumos pi
        JOIN insumos i ON i.id = pi.insumo_id
        WHERE pi.produto_id = item.produto_id AND i.controla_estoque = true
      LOOP
        estoque_disp := ingrediente.estoque_atual;
        IF estoque_disp < (ingrediente.quantidade_usada * item.quantidade) THEN
          RAISE EXCEPTION 'Insumo insuficiente: "%" — disponível: %, necessário: %',
            ingrediente.nome,
            estoque_disp,
            (ingrediente.quantidade_usada * item.quantidade);
        END IF;
      END LOOP;
    END LOOP;

    -- Se passou validação, debitar
    FOR item IN
      SELECT ci.produto_id, ci.quantidade
      FROM comanda_itens ci
      WHERE ci.comanda_id = NEW.id
    LOOP
      FOR ingrediente IN
        SELECT pi.insumo_id, pi.quantidade_usada, i.controla_estoque
        FROM produto_insumos pi
        JOIN insumos i ON i.id = pi.insumo_id
        WHERE pi.produto_id = item.produto_id AND i.controla_estoque = true
      LOOP
        UPDATE insumos
        SET
          estoque_atual = estoque_atual - (ingrediente.quantidade_usada * item.quantidade),
          updated_at = now()
        WHERE id = ingrediente.insumo_id;
      END LOOP;
    END LOOP;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_debitar_insumos_ao_fechar
  BEFORE UPDATE ON public.comandas
  FOR EACH ROW EXECUTE FUNCTION public.debitar_insumos_comanda();
