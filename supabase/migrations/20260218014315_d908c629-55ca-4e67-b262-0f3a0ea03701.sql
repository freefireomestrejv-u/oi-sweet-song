
-- ============================================================
-- PARTE 1: Tabela de adicionais configuráveis
-- ============================================================
CREATE TABLE public.configuracoes_adicionais_comanda (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  estabelecimento_id uuid NOT NULL,
  nome text NOT NULL,
  tipo text NOT NULL DEFAULT 'boolean', -- boolean | selecao_unica | multipla
  opcoes jsonb NULL, -- array de strings para selecao_unica/multipla
  ativo boolean NOT NULL DEFAULT true,
  ordem integer NOT NULL DEFAULT 0,
  criado_em timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT fk_adicionais_estabelecimento
    FOREIGN KEY (estabelecimento_id)
    REFERENCES public.estabelecimentos(id)
);

ALTER TABLE public.configuracoes_adicionais_comanda ENABLE ROW LEVEL SECURITY;

CREATE POLICY "admin_select_adicionais_comanda" ON public.configuracoes_adicionais_comanda
  FOR SELECT USING (belongs_to_estabelecimento(estabelecimento_id) AND is_admin());

CREATE POLICY "admin_insert_adicionais_comanda" ON public.configuracoes_adicionais_comanda
  FOR INSERT WITH CHECK (belongs_to_estabelecimento(estabelecimento_id) AND is_admin());

CREATE POLICY "admin_update_adicionais_comanda" ON public.configuracoes_adicionais_comanda
  FOR UPDATE USING (belongs_to_estabelecimento(estabelecimento_id) AND is_admin());

CREATE POLICY "admin_delete_adicionais_comanda" ON public.configuracoes_adicionais_comanda
  FOR DELETE USING (belongs_to_estabelecimento(estabelecimento_id) AND is_admin());

-- Atendentes podem ver adicionais ativos
CREATE POLICY "atendente_select_adicionais_comanda" ON public.configuracoes_adicionais_comanda
  FOR SELECT USING (belongs_to_estabelecimento(estabelecimento_id) AND is_atendente() AND ativo = true);

-- ============================================================
-- PARTE 2 & 3: Campos adicionais e observacoes em comandas
-- ============================================================
ALTER TABLE public.comandas
  ADD COLUMN IF NOT EXISTS adicionais jsonb NULL,
  ADD COLUMN IF NOT EXISTS observacoes text NULL;

-- ============================================================
-- PARTE 4: Campos modo e observacao_item em comanda_itens
-- ============================================================
ALTER TABLE public.comanda_itens
  ADD COLUMN IF NOT EXISTS modo text NOT NULL DEFAULT 'aqui', -- aqui | viagem
  ADD COLUMN IF NOT EXISTS observacao_item text NULL,
  ADD COLUMN IF NOT EXISTS atualizado_em timestamp with time zone NOT NULL DEFAULT now();

-- Trigger para atualizar atualizado_em
CREATE OR REPLACE FUNCTION public.update_comanda_item_atualizado_em()
RETURNS TRIGGER AS $$
BEGIN
  NEW.atualizado_em = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = public;

CREATE TRIGGER trg_comanda_item_atualizado_em
  BEFORE UPDATE ON public.comanda_itens
  FOR EACH ROW
  EXECUTE FUNCTION public.update_comanda_item_atualizado_em();

-- ============================================================
-- Ampliar tipo da fila_impressao para incluir tipo de evento
-- ============================================================
ALTER TABLE public.fila_impressao
  ADD COLUMN IF NOT EXISTS tipo_evento text NOT NULL DEFAULT 'novo_item';
  -- novo_item | remocao_item | atualizacao_item | atualizacao_comanda
