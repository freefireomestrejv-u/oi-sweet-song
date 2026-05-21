
-- ══════════════════════════════════════════════
-- Cardápio Digital — Tabelas e Storage
-- ══════════════════════════════════════════════

-- 1. Configuração principal do cardápio digital
CREATE TABLE public.cardapio_digital (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  estabelecimento_id uuid REFERENCES public.estabelecimentos(id) ON DELETE CASCADE,
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE,
  slug text NOT NULL UNIQUE,
  nome_estabelecimento text NOT NULL,
  logo_url text,
  cor_principal text NOT NULL DEFAULT '#84cc16',
  whatsapp text NOT NULL,
  oferece_entrega boolean NOT NULL DEFAULT false,
  formas_pagamento_entrega text[] DEFAULT '{}',
  ativo boolean NOT NULL DEFAULT true,
  criado_em timestamptz NOT NULL DEFAULT now(),
  atualizado_em timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT cardapio_digital_owner CHECK (
    (estabelecimento_id IS NOT NULL) OR (user_id IS NOT NULL)
  )
);

CREATE UNIQUE INDEX idx_cardapio_digital_estab ON public.cardapio_digital(estabelecimento_id) WHERE estabelecimento_id IS NOT NULL;
CREATE UNIQUE INDEX idx_cardapio_digital_user ON public.cardapio_digital(user_id) WHERE user_id IS NOT NULL AND estabelecimento_id IS NULL;

-- 2. Categorias do cardápio digital
CREATE TABLE public.cardapio_digital_categorias (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  cardapio_id uuid NOT NULL REFERENCES public.cardapio_digital(id) ON DELETE CASCADE,
  nome text NOT NULL,
  ordem integer NOT NULL DEFAULT 0,
  ativo boolean NOT NULL DEFAULT true,
  criado_em timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_cdc_cardapio ON public.cardapio_digital_categorias(cardapio_id);

-- 3. Produtos do cardápio digital
CREATE TABLE public.cardapio_digital_produtos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  categoria_id uuid NOT NULL REFERENCES public.cardapio_digital_categorias(id) ON DELETE CASCADE,
  cardapio_id uuid NOT NULL REFERENCES public.cardapio_digital(id) ON DELETE CASCADE,
  nome text NOT NULL,
  descricao text,
  preco numeric NOT NULL DEFAULT 0,
  foto_url text,
  ativo boolean NOT NULL DEFAULT true,
  ordem integer NOT NULL DEFAULT 0,
  criado_em timestamptz NOT NULL DEFAULT now(),
  atualizado_em timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_cdp_categoria ON public.cardapio_digital_produtos(categoria_id);
CREATE INDEX idx_cdp_cardapio ON public.cardapio_digital_produtos(cardapio_id);

-- 4. Trigger para atualizar atualizado_em
CREATE OR REPLACE FUNCTION public.update_cardapio_digital_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.atualizado_em = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = public;

CREATE TRIGGER trg_cardapio_digital_updated
  BEFORE UPDATE ON public.cardapio_digital
  FOR EACH ROW EXECUTE FUNCTION public.update_cardapio_digital_updated_at();

CREATE TRIGGER trg_cdp_updated
  BEFORE UPDATE ON public.cardapio_digital_produtos
  FOR EACH ROW EXECUTE FUNCTION public.update_cardapio_digital_updated_at();

-- 5. Trigger para auto-gerar ordem nas categorias
CREATE OR REPLACE FUNCTION public.set_cardapio_digital_cat_ordem()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.ordem = 0 THEN
    SELECT COALESCE(MAX(ordem), 0) + 1 INTO NEW.ordem
    FROM public.cardapio_digital_categorias
    WHERE cardapio_id = NEW.cardapio_id;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = public;

CREATE TRIGGER trg_cdc_ordem
  BEFORE INSERT ON public.cardapio_digital_categorias
  FOR EACH ROW EXECUTE FUNCTION public.set_cardapio_digital_cat_ordem();

-- 6. Trigger para auto-gerar ordem nos produtos
CREATE OR REPLACE FUNCTION public.set_cardapio_digital_prod_ordem()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.ordem = 0 THEN
    SELECT COALESCE(MAX(ordem), 0) + 1 INTO NEW.ordem
    FROM public.cardapio_digital_produtos
    WHERE categoria_id = NEW.categoria_id;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = public;

CREATE TRIGGER trg_cdp_ordem
  BEFORE INSERT ON public.cardapio_digital_produtos
  FOR EACH ROW EXECUTE FUNCTION public.set_cardapio_digital_prod_ordem();

-- 7. Helper: check if user owns cardapio
CREATE OR REPLACE FUNCTION public.owns_cardapio_digital(p_cardapio_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.cardapio_digital
    WHERE id = p_cardapio_id
    AND (
      (estabelecimento_id IS NOT NULL AND belongs_to_estabelecimento(estabelecimento_id))
      OR
      (user_id = auth.uid() AND estabelecimento_id IS NULL)
    )
  )
$$;

-- ══════════════════════════════════════════════
-- RLS Policies
-- ══════════════════════════════════════════════

-- cardapio_digital
ALTER TABLE public.cardapio_digital ENABLE ROW LEVEL SECURITY;

CREATE POLICY "public_select_cardapio_digital"
  ON public.cardapio_digital FOR SELECT
  USING (ativo = true);

CREATE POLICY "owner_insert_cardapio_digital"
  ON public.cardapio_digital FOR INSERT
  TO authenticated
  WITH CHECK (
    (estabelecimento_id IS NOT NULL AND belongs_to_estabelecimento(estabelecimento_id) AND is_admin())
    OR
    (user_id = auth.uid() AND estabelecimento_id IS NULL)
  );

CREATE POLICY "owner_update_cardapio_digital"
  ON public.cardapio_digital FOR UPDATE
  TO authenticated
  USING (
    (estabelecimento_id IS NOT NULL AND belongs_to_estabelecimento(estabelecimento_id) AND is_admin())
    OR
    (user_id = auth.uid() AND estabelecimento_id IS NULL)
  );

CREATE POLICY "owner_delete_cardapio_digital"
  ON public.cardapio_digital FOR DELETE
  TO authenticated
  USING (
    (estabelecimento_id IS NOT NULL AND belongs_to_estabelecimento(estabelecimento_id) AND is_admin())
    OR
    (user_id = auth.uid() AND estabelecimento_id IS NULL)
  );

-- cardapio_digital_categorias
ALTER TABLE public.cardapio_digital_categorias ENABLE ROW LEVEL SECURITY;

CREATE POLICY "public_select_cdc"
  ON public.cardapio_digital_categorias FOR SELECT
  USING (true);

CREATE POLICY "owner_insert_cdc"
  ON public.cardapio_digital_categorias FOR INSERT
  TO authenticated
  WITH CHECK (owns_cardapio_digital(cardapio_id));

CREATE POLICY "owner_update_cdc"
  ON public.cardapio_digital_categorias FOR UPDATE
  TO authenticated
  USING (owns_cardapio_digital(cardapio_id));

CREATE POLICY "owner_delete_cdc"
  ON public.cardapio_digital_categorias FOR DELETE
  TO authenticated
  USING (owns_cardapio_digital(cardapio_id));

-- cardapio_digital_produtos
ALTER TABLE public.cardapio_digital_produtos ENABLE ROW LEVEL SECURITY;

CREATE POLICY "public_select_cdp"
  ON public.cardapio_digital_produtos FOR SELECT
  USING (true);

CREATE POLICY "owner_insert_cdp"
  ON public.cardapio_digital_produtos FOR INSERT
  TO authenticated
  WITH CHECK (owns_cardapio_digital(cardapio_id));

CREATE POLICY "owner_update_cdp"
  ON public.cardapio_digital_produtos FOR UPDATE
  TO authenticated
  USING (owns_cardapio_digital(cardapio_id));

CREATE POLICY "owner_delete_cdp"
  ON public.cardapio_digital_produtos FOR DELETE
  TO authenticated
  USING (owns_cardapio_digital(cardapio_id));

-- ══════════════════════════════════════════════
-- Storage bucket para imagens do cardápio digital
-- ══════════════════════════════════════════════

INSERT INTO storage.buckets (id, name, public)
VALUES ('cardapio-digital', 'cardapio-digital', true);

CREATE POLICY "public_read_cardapio_digital_images"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'cardapio-digital');

CREATE POLICY "auth_upload_cardapio_digital_images"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (bucket_id = 'cardapio-digital');

CREATE POLICY "auth_update_cardapio_digital_images"
  ON storage.objects FOR UPDATE
  TO authenticated
  USING (bucket_id = 'cardapio-digital');

CREATE POLICY "auth_delete_cardapio_digital_images"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (bucket_id = 'cardapio-digital');
