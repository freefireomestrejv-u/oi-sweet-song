ALTER TABLE public.cardapio_digital_adicionais_grupos
ADD COLUMN tipo_acao text NOT NULL DEFAULT 'adicionar';

COMMENT ON COLUMN public.cardapio_digital_adicionais_grupos.tipo_acao IS 'adicionar = cliente adiciona itens ao pedido; remover = cliente remove ingredientes do pedido';