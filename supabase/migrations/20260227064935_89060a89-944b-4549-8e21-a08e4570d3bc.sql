-- Add KDS toggle to estabelecimentos
ALTER TABLE public.estabelecimentos
ADD COLUMN usa_kds boolean NOT NULL DEFAULT true;

COMMENT ON COLUMN public.estabelecimentos.usa_kds IS 'Whether the establishment uses the production panel (KDS). When false, orders do not go to production and tempo_producao_segundos is not tracked.';