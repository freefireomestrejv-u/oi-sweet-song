
-- Trigger: ao inserir uma venda rápida com caixa_id, atualiza os totais do caixa
CREATE OR REPLACE FUNCTION public.atualizar_caixa_venda_rapida()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  IF NEW.caixa_id IS NOT NULL THEN
    UPDATE public.caixas
    SET
      total_dinheiro = total_dinheiro + CASE WHEN NEW.forma_pagamento = 'dinheiro' THEN NEW.valor_total ELSE 0 END,
      total_credito  = total_credito  + CASE WHEN NEW.forma_pagamento = 'credito'  THEN NEW.valor_total ELSE 0 END,
      total_debito   = total_debito   + CASE WHEN NEW.forma_pagamento = 'debito'   THEN NEW.valor_total ELSE 0 END,
      total_pix      = total_pix      + CASE WHEN NEW.forma_pagamento = 'pix'      THEN NEW.valor_total ELSE 0 END,
      total_geral    = total_geral    + NEW.valor_total
    WHERE id = NEW.caixa_id;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_atualizar_caixa_venda_rapida
AFTER INSERT ON public.vendas_rapidas
FOR EACH ROW
EXECUTE FUNCTION public.atualizar_caixa_venda_rapida();
