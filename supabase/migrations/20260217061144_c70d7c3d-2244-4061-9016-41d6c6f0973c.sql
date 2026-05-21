
-- Add fields to comandas for mesa and cliente
ALTER TABLE public.comandas
ADD COLUMN numero_mesa text,
ADD COLUMN nome_cliente text;

-- Add estilo_comanda to estabelecimentos
ALTER TABLE public.estabelecimentos
ADD COLUMN estilo_comanda text NOT NULL DEFAULT 'numero_sequencial';
