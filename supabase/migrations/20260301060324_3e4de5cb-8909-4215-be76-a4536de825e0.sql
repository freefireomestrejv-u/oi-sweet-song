
-- 1. Horário de funcionamento + Endereço + Banner no cardápio digital
ALTER TABLE public.cardapio_digital
  ADD COLUMN IF NOT EXISTS endereco text,
  ADD COLUMN IF NOT EXISTS banner_url text,
  ADD COLUMN IF NOT EXISTS horario_funcionamento jsonb DEFAULT '[]'::jsonb;
-- horario_funcionamento: array de objetos { dia: 0-6, aberto: boolean, hora_abre: "09:00", hora_fecha: "22:00" }

-- 2. Badge e destaque nos produtos do cardápio digital
ALTER TABLE public.cardapio_digital_produtos
  ADD COLUMN IF NOT EXISTS badge text,
  ADD COLUMN IF NOT EXISTS destaque boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS preco_original numeric;
-- badge: 'novidade' | 'recomendado' | 'mais_pedido' | 'promocao' | null
-- preco_original: preço antes da promoção (quando badge = 'promocao')

-- 3. Tabela de grupos de adicionais por produto
CREATE TABLE IF NOT EXISTS public.cardapio_digital_adicionais_grupos (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  produto_id uuid NOT NULL REFERENCES public.cardapio_digital_produtos(id) ON DELETE CASCADE,
  cardapio_id uuid NOT NULL REFERENCES public.cardapio_digital(id) ON DELETE CASCADE,
  nome text NOT NULL,
  tipo_selecao text NOT NULL DEFAULT 'unica', -- 'unica' ou 'multipla'
  obrigatorio boolean NOT NULL DEFAULT false,
  ordem integer NOT NULL DEFAULT 0,
  criado_em timestamp with time zone NOT NULL DEFAULT now()
);

ALTER TABLE public.cardapio_digital_adicionais_grupos ENABLE ROW LEVEL SECURITY;

CREATE POLICY "public_select_cdag" ON public.cardapio_digital_adicionais_grupos
  FOR SELECT USING (true);

CREATE POLICY "owner_insert_cdag" ON public.cardapio_digital_adicionais_grupos
  FOR INSERT WITH CHECK (owns_cardapio_digital(cardapio_id));

CREATE POLICY "owner_update_cdag" ON public.cardapio_digital_adicionais_grupos
  FOR UPDATE USING (owns_cardapio_digital(cardapio_id));

CREATE POLICY "owner_delete_cdag" ON public.cardapio_digital_adicionais_grupos
  FOR DELETE USING (owns_cardapio_digital(cardapio_id));

-- 4. Tabela de opções dentro de cada grupo
CREATE TABLE IF NOT EXISTS public.cardapio_digital_adicionais_opcoes (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  grupo_id uuid NOT NULL REFERENCES public.cardapio_digital_adicionais_grupos(id) ON DELETE CASCADE,
  nome text NOT NULL,
  preco numeric NOT NULL DEFAULT 0,
  ordem integer NOT NULL DEFAULT 0,
  criado_em timestamp with time zone NOT NULL DEFAULT now()
);

ALTER TABLE public.cardapio_digital_adicionais_opcoes ENABLE ROW LEVEL SECURITY;

CREATE POLICY "public_select_cdao" ON public.cardapio_digital_adicionais_opcoes
  FOR SELECT USING (true);

CREATE POLICY "owner_insert_cdao" ON public.cardapio_digital_adicionais_opcoes
  FOR INSERT WITH CHECK (
    EXISTS (SELECT 1 FROM public.cardapio_digital_adicionais_grupos g WHERE g.id = grupo_id AND owns_cardapio_digital(g.cardapio_id))
  );

CREATE POLICY "owner_update_cdao" ON public.cardapio_digital_adicionais_opcoes
  FOR UPDATE USING (
    EXISTS (SELECT 1 FROM public.cardapio_digital_adicionais_grupos g WHERE g.id = grupo_id AND owns_cardapio_digital(g.cardapio_id))
  );

CREATE POLICY "owner_delete_cdao" ON public.cardapio_digital_adicionais_opcoes
  FOR DELETE USING (
    EXISTS (SELECT 1 FROM public.cardapio_digital_adicionais_grupos g WHERE g.id = grupo_id AND owns_cardapio_digital(g.cardapio_id))
  );
