-- Remove the duplicate trigger that causes double stock deduction
-- Both triggers call the same function debitar_estoque_comanda()
-- Keep only trg_debitar_estoque_comanda, drop the duplicate
DROP TRIGGER IF EXISTS debitar_estoque_ao_fechar ON public.comandas;

-- Also drop the old trigger from the initial migration if it still exists
DROP TRIGGER IF EXISTS trg_baixa_estoque_fechar_comanda ON public.comandas;