
-- Tabela de vendas rápidas (PDV Simplificado)
CREATE TABLE public.vendas_rapidas (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  estabelecimento_id uuid NOT NULL REFERENCES public.estabelecimentos(id),
  caixa_id uuid REFERENCES public.caixas(id),
  registrado_por uuid NOT NULL REFERENCES public.usuarios(id),
  forma_pagamento text NOT NULL DEFAULT 'dinheiro',
  valor_total numeric NOT NULL DEFAULT 0,
  observacoes text,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

-- Itens da venda rápida
CREATE TABLE public.venda_rapida_itens (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  venda_rapida_id uuid NOT NULL REFERENCES public.vendas_rapidas(id) ON DELETE CASCADE,
  produto_id uuid NOT NULL REFERENCES public.produtos(id),
  nome_produto text NOT NULL,
  quantidade integer NOT NULL DEFAULT 1,
  preco_unitario numeric NOT NULL,
  subtotal numeric NOT NULL
);

-- RLS vendas_rapidas
ALTER TABLE public.vendas_rapidas ENABLE ROW LEVEL SECURITY;

CREATE POLICY "admin_select_vendas_rapidas" ON public.vendas_rapidas
  FOR SELECT USING (belongs_to_estabelecimento(estabelecimento_id) AND is_admin());
CREATE POLICY "admin_insert_vendas_rapidas" ON public.vendas_rapidas
  FOR INSERT WITH CHECK (belongs_to_estabelecimento(estabelecimento_id) AND is_admin());
CREATE POLICY "admin_delete_vendas_rapidas" ON public.vendas_rapidas
  FOR DELETE USING (belongs_to_estabelecimento(estabelecimento_id) AND is_admin());

CREATE POLICY "atendente_select_vendas_rapidas" ON public.vendas_rapidas
  FOR SELECT USING (belongs_to_estabelecimento(estabelecimento_id) AND is_atendente());
CREATE POLICY "atendente_insert_vendas_rapidas" ON public.vendas_rapidas
  FOR INSERT WITH CHECK (belongs_to_estabelecimento(estabelecimento_id) AND is_atendente());

-- RLS venda_rapida_itens
ALTER TABLE public.venda_rapida_itens ENABLE ROW LEVEL SECURITY;

CREATE POLICY "admin_select_venda_rapida_itens" ON public.venda_rapida_itens
  FOR SELECT USING (EXISTS (
    SELECT 1 FROM vendas_rapidas v WHERE v.id = venda_rapida_itens.venda_rapida_id
    AND belongs_to_estabelecimento(v.estabelecimento_id) AND is_admin()
  ));
CREATE POLICY "admin_insert_venda_rapida_itens" ON public.venda_rapida_itens
  FOR INSERT WITH CHECK (EXISTS (
    SELECT 1 FROM vendas_rapidas v WHERE v.id = venda_rapida_itens.venda_rapida_id
    AND belongs_to_estabelecimento(v.estabelecimento_id) AND is_admin()
  ));

CREATE POLICY "atendente_select_venda_rapida_itens" ON public.venda_rapida_itens
  FOR SELECT USING (EXISTS (
    SELECT 1 FROM vendas_rapidas v WHERE v.id = venda_rapida_itens.venda_rapida_id
    AND belongs_to_estabelecimento(v.estabelecimento_id) AND is_atendente()
  ));
CREATE POLICY "atendente_insert_venda_rapida_itens" ON public.venda_rapida_itens
  FOR INSERT WITH CHECK (EXISTS (
    SELECT 1 FROM vendas_rapidas v WHERE v.id = venda_rapida_itens.venda_rapida_id
    AND belongs_to_estabelecimento(v.estabelecimento_id) AND is_atendente()
  ));

-- Índices
CREATE INDEX idx_vendas_rapidas_estab ON public.vendas_rapidas(estabelecimento_id);
CREATE INDEX idx_vendas_rapidas_caixa ON public.vendas_rapidas(caixa_id);
CREATE INDEX idx_vendas_rapidas_created ON public.vendas_rapidas(created_at DESC);
CREATE INDEX idx_venda_rapida_itens_venda ON public.venda_rapida_itens(venda_rapida_id);
