-- 1. Add stock control fields to produtos
ALTER TABLE public.produtos
  ADD COLUMN IF NOT EXISTS controla_estoque boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS estoque_minimo integer NOT NULL DEFAULT 0;

-- 2. Function: check and debit stock when comanda is closed
CREATE OR REPLACE FUNCTION public.debitar_estoque_comanda()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  item RECORD;
  estoque_disponivel integer;
BEGIN
  -- Only act when status changes to 'fechada'
  IF NEW.status = 'fechada' AND OLD.status != 'fechada' THEN
    -- Check stock for all items
    FOR item IN
      SELECT ci.produto_id, ci.quantidade, ci.nome_produto, p.controla_estoque, e.quantidade_atual
      FROM comanda_itens ci
      JOIN produtos p ON p.id = ci.produto_id
      LEFT JOIN estoque e ON e.produto_id = ci.produto_id
      WHERE ci.comanda_id = NEW.id AND p.controla_estoque = true
    LOOP
      estoque_disponivel := COALESCE(item.quantidade_atual, 0);
      IF estoque_disponivel < item.quantidade THEN
        RAISE EXCEPTION 'Estoque insuficiente para "%". Disponível: %, necessário: %',
          item.nome_produto, estoque_disponivel, item.quantidade;
      END IF;
    END LOOP;

    -- Debit stock for items with stock control enabled
    FOR item IN
      SELECT ci.produto_id, ci.quantidade, u.id as usuario_id
      FROM comanda_itens ci
      JOIN produtos p ON p.id = ci.produto_id
      LEFT JOIN usuarios u ON u.id = NEW.criada_por
      WHERE ci.comanda_id = NEW.id AND p.controla_estoque = true
    LOOP
      INSERT INTO movimentacoes_estoque (produto_id, tipo, quantidade, usuario_id, observacao)
      VALUES (item.produto_id, 'venda', item.quantidade, item.usuario_id,
              'Venda via comanda #' || NEW.numero);
    END LOOP;
  END IF;

  RETURN NEW;
END;
$$;

-- 3. Attach trigger to comandas
DROP TRIGGER IF EXISTS debitar_estoque_ao_fechar ON public.comandas;
CREATE TRIGGER debitar_estoque_ao_fechar
  BEFORE UPDATE ON public.comandas
  FOR EACH ROW
  EXECUTE FUNCTION public.debitar_estoque_comanda();