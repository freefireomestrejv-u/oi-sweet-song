-- Add manual discount column to comandas
ALTER TABLE public.comandas ADD COLUMN desconto_manual numeric NOT NULL DEFAULT 0;