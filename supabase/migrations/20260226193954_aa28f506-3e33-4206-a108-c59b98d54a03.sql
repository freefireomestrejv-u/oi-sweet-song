
ALTER TABLE public.estabelecimentos ADD COLUMN IF NOT EXISTS onboarding_step integer NOT NULL DEFAULT 1;

-- Set step to 7 (complete) for establishments that already finished onboarding
UPDATE public.estabelecimentos SET onboarding_step = 7 WHERE onboarding_concluido = true;
