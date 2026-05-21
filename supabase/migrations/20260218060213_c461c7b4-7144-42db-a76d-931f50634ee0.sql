
-- Tornar produto_id nullable na tabela perdas (insumos e preparos não têm produto_id)
ALTER TABLE public.perdas ALTER COLUMN produto_id DROP NOT NULL;

-- Remover o trigger calcular_custo_perda que referencia produto_id obrigatoriamente
-- pois AbaPerdasEstoque.tsx já calcula o custo manualmente no frontend
DROP TRIGGER IF EXISTS calcular_custo_perda ON public.perdas;
DROP TRIGGER IF EXISTS movimentar_estoque_perda ON public.perdas;
