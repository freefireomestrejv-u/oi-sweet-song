
-- 1. Criar tabela caixas
CREATE TABLE public.caixas (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  estabelecimento_id uuid NOT NULL,
  aberto_por uuid NOT NULL,
  aberto_em timestamp with time zone NOT NULL DEFAULT now(),
  valor_inicial numeric(10,2) NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'aberto',
  fechado_por uuid,
  fechado_em timestamp with time zone,
  total_dinheiro numeric(10,2) NOT NULL DEFAULT 0,
  total_credito numeric(10,2) NOT NULL DEFAULT 0,
  total_debito numeric(10,2) NOT NULL DEFAULT 0,
  total_pix numeric(10,2) NOT NULL DEFAULT 0,
  total_geral numeric(10,2) NOT NULL DEFAULT 0,
  valor_contado_dinheiro numeric(10,2),
  diferenca_dinheiro numeric(10,2),
  CONSTRAINT caixas_status_check CHECK (status IN ('aberto', 'fechado')),
  CONSTRAINT caixas_estabelecimento_fkey FOREIGN KEY (estabelecimento_id) REFERENCES public.estabelecimentos(id),
  CONSTRAINT caixas_aberto_por_fkey FOREIGN KEY (aberto_por) REFERENCES public.usuarios(id),
  CONSTRAINT caixas_fechado_por_fkey FOREIGN KEY (fechado_por) REFERENCES public.usuarios(id)
);

-- Índices
CREATE INDEX idx_caixas_estabelecimento ON public.caixas(estabelecimento_id);
CREATE INDEX idx_caixas_status ON public.caixas(status);

-- Impedir mais de um caixa aberto por estabelecimento
CREATE UNIQUE INDEX idx_caixas_um_aberto_por_estabelecimento
  ON public.caixas(estabelecimento_id)
  WHERE status = 'aberto';

-- 2. Adicionar caixa_id na tabela comandas
ALTER TABLE public.comandas
  ADD COLUMN IF NOT EXISTS caixa_id uuid REFERENCES public.caixas(id);

CREATE INDEX IF NOT EXISTS idx_comandas_caixa ON public.comandas(caixa_id);

-- 3. Enable RLS
ALTER TABLE public.caixas ENABLE ROW LEVEL SECURITY;

-- RLS para admin
CREATE POLICY "admin_select_caixas" ON public.caixas
  FOR SELECT USING (belongs_to_estabelecimento(estabelecimento_id) AND is_admin());

CREATE POLICY "admin_insert_caixas" ON public.caixas
  FOR INSERT WITH CHECK (belongs_to_estabelecimento(estabelecimento_id) AND is_admin());

CREATE POLICY "admin_update_caixas" ON public.caixas
  FOR UPDATE USING (belongs_to_estabelecimento(estabelecimento_id) AND is_admin());

-- RLS para atendente
CREATE POLICY "atendente_select_caixas" ON public.caixas
  FOR SELECT USING (belongs_to_estabelecimento(estabelecimento_id) AND is_atendente());

CREATE POLICY "atendente_insert_caixas" ON public.caixas
  FOR INSERT WITH CHECK (belongs_to_estabelecimento(estabelecimento_id) AND is_atendente());

CREATE POLICY "atendente_update_caixas" ON public.caixas
  FOR UPDATE USING (belongs_to_estabelecimento(estabelecimento_id) AND is_atendente());

-- 4. Trigger: ao fechar comanda, atualizar totais do caixa
CREATE OR REPLACE FUNCTION public.atualizar_totais_caixa()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Só age quando comanda muda para 'fechada' e tem caixa_id
  IF NEW.status = 'fechada' AND OLD.status != 'fechada' AND NEW.caixa_id IS NOT NULL THEN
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

CREATE TRIGGER trg_atualizar_totais_caixa
  AFTER UPDATE ON public.comandas
  FOR EACH ROW
  EXECUTE FUNCTION public.atualizar_totais_caixa();

-- Adicionar caixas à publicação do realtime
ALTER PUBLICATION supabase_realtime ADD TABLE public.caixas;
