
-- Update plan prices (monthly)
UPDATE public.planos SET preco_mensal = 127 WHERE nome = 'Essencial';
UPDATE public.planos SET preco_mensal = 247 WHERE nome = 'Profissional';
UPDATE public.planos SET preco_mensal = 0 WHERE nome = 'Business';

-- Add Mercado Pago tracking columns to assinaturas
ALTER TABLE public.assinaturas 
  ADD COLUMN IF NOT EXISTS mp_subscription_id text,
  ADD COLUMN IF NOT EXISTS mp_payer_email text,
  ADD COLUMN IF NOT EXISTS mp_plan_id text,
  ADD COLUMN IF NOT EXISTS periodo text NOT NULL DEFAULT 'mensal';

-- Create index for MP subscription lookup
CREATE INDEX IF NOT EXISTS idx_assinaturas_mp_subscription ON public.assinaturas(mp_subscription_id);
