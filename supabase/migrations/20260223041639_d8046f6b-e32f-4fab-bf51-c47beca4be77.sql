
-- Ensure all existing manual cost products have stock control enabled
UPDATE public.produtos SET controla_estoque = true WHERE modo_custo = 'manual' AND controla_estoque = false;

-- Create estoque rows for manual products that don't have one yet
INSERT INTO public.estoque (produto_id, quantidade_atual)
SELECT id, 0 FROM public.produtos
WHERE modo_custo = 'manual' AND id NOT IN (SELECT produto_id FROM public.estoque)
ON CONFLICT (produto_id) DO NOTHING;
