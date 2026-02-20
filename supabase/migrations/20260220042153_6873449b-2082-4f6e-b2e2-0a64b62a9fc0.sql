
DO $$
DECLARE
  v_estab    uuid := 'abf434bb-f54f-4143-b634-c607d7513531';
  v_user     uuid := '7a63c34b-510e-4e00-92a3-d306ec59cf94';
  v_caixa    uuid := 'ede1773d-04ad-4154-9d3a-5b783583f6d7';
  v_cmd      uuid;
  i          integer;
BEGIN

  -- ── 1. CATEGORIAS ────────────────────────────────────────────────────
  INSERT INTO categorias (estabelecimento_id, nome, ordem_exibicao, ativo)
  VALUES
    (v_estab, 'Bebidas',    2, true),
    (v_estab, 'Sobremesas', 3, true),
    (v_estab, 'Executivo',  4, true)
  ON CONFLICT DO NOTHING;

  -- ── 2. PRODUTOS ──────────────────────────────────────────────────────
  INSERT INTO produtos (estabelecimento_id, categoria_id, nome, preco_venda, preco_custo, ativo, setor, modo_custo, ordem_exibicao)
  SELECT v_estab, cat.id, p.nome, p.pv::numeric, p.pc::numeric, true, p.setor, 'manual', p.ord::integer
  FROM (VALUES
    ('Bebidas',    'Coca-Cola 600ml',            '12.00', '3.50',  'balcao', '1'),
    ('Bebidas',    'Suco Natural 500ml',          '16.00', '4.00',  'balcao', '2'),
    ('Bebidas',    'Água Mineral 500ml',           '6.00', '1.20',  'balcao', '3'),
    ('Bebidas',    'Cerveja Artesanal 330ml',     '22.00', '7.00',  'balcao', '4'),
    ('Sobremesas', 'Pudim de Leite Condensado',   '18.00', '5.50',  'cozinha','1'),
    ('Sobremesas', 'Brownie com Sorvete',          '24.00', '8.00',  'cozinha','2'),
    ('Executivo',  'Prato do Dia',                '35.90', '12.00', 'cozinha','1'),
    ('Executivo',  'Prato Grelhado Premium',      '52.90', '17.00', 'cozinha','2')
  ) AS p(cat_nome, nome, pv, pc, setor, ord)
  JOIN categorias cat ON cat.nome = p.cat_nome AND cat.estabelecimento_id = v_estab
  WHERE NOT EXISTS (SELECT 1 FROM produtos WHERE estabelecimento_id = v_estab AND nome = p.nome);

  INSERT INTO produtos (estabelecimento_id, categoria_id, nome, preco_venda, preco_custo, ativo, setor, modo_custo, ordem_exibicao)
  SELECT v_estab, 'cd383684-c1f4-4df5-a9e5-9cde2904bd48', p.nome, p.pv::numeric, p.pc::numeric, true, 'cozinha', 'manual', p.ord::integer
  FROM (VALUES
    ('X-Burguer Artesanal',   '32.90', '11.00', '10'),
    ('X-Bacon Premium',        '42.90', '14.50', '11'),
    ('X-Egg Especial',         '38.90', '12.00', '12'),
    ('Combo Família (4 und)', '149.90', '48.00', '13')
  ) AS p(nome, pv, pc, ord)
  WHERE NOT EXISTS (SELECT 1 FROM produtos WHERE estabelecimento_id = v_estab AND nome = p.nome);

  -- ── 3. CONFIG FINANCEIRA ─────────────────────────────────────────────
  UPDATE configuracoes_financeiras SET
    taxa_credito_percentual = 2.5,
    taxa_debito_percentual  = 1.8,
    tipo_imposto            = 'percentual',
    percentual_imposto      = 8.0,
    dia_fechamento          = 25
  WHERE estabelecimento_id = v_estab;

  -- ── 4. GASTOS FIXOS ──────────────────────────────────────────────────
  INSERT INTO gastos_fixos (estabelecimento_id, descricao, valor, ativo)
  VALUES
    (v_estab, 'Aluguel do Imóvel',            12500.00, true),
    (v_estab, 'Folha de Pagamento (8 func)',   38400.00, true),
    (v_estab, 'Energia Elétrica',               4200.00, true),
    (v_estab, 'Água e Esgoto',                    980.00, true),
    (v_estab, 'Internet e Telefone',               450.00, true),
    (v_estab, 'Sistema de Gestão (SaaS)',           399.00, true),
    (v_estab, 'Seguro Empresarial',               1200.00, true),
    (v_estab, 'Contabilidade',                    1800.00, true),
    (v_estab, 'Marketing Digital',                3500.00, true),
    (v_estab, 'Manutenção de Equipamentos',        2100.00, true);

  -- ── 5. GASTOS VARIÁVEIS ───────────────────────────────────────────────
  INSERT INTO gastos_variaveis (estabelecimento_id, descricao, valor, data_referencia)
  VALUES
    (v_estab, 'Compra de Insumos - Carnes',   28500.00, current_date - 20),
    (v_estab, 'Compra de Insumos - Vegetais',  8200.00, current_date - 18),
    (v_estab, 'Embalagens e Descartáveis',      3400.00, current_date - 15),
    (v_estab, 'Bebidas e Refrigerantes',         9800.00, current_date - 12),
    (v_estab, 'Gás GLP (botijões)',              2600.00, current_date - 10),
    (v_estab, 'Produtos de Limpeza',             1100.00, current_date -  8),
    (v_estab, 'Uniformes Equipe',                2200.00, current_date -  5),
    (v_estab, 'Manutenção Câmara Fria',          3800.00, current_date -  3);

  -- ── 6. META ──────────────────────────────────────────────────────────
  DELETE FROM metas_financeiras WHERE estabelecimento_id = v_estab;
  INSERT INTO metas_financeiras (estabelecimento_id, tipo, valor_meta, periodo, data_inicio, data_fim, descricao, ativo)
  VALUES (
    v_estab, 'faturamento', 350000.00, 'mensal',
    date_trunc('month', current_date)::date,
    (date_trunc('month', current_date) + interval '1 month - 1 day')::date,
    'Meta de faturamento mensal', true
  );

  -- ── 7. COMANDAS FECHADAS ─────────────────────────────────────────────
  FOR i IN 1..80 LOOP
    v_cmd := gen_random_uuid();

    INSERT INTO comandas (
      id, estabelecimento_id, criada_por, numero, numero_diario,
      status, status_pagamento, status_producao,
      nome_cliente, forma_pagamento,
      valor_total, valor_pago,
      created_at, closed_at, caixa_id
    ) VALUES (
      v_cmd, v_estab, v_user,
      3000 + i, i,
      'fechada', 'quitado', 'concluido',
      'Cliente #' || i,
      CASE (i % 4) WHEN 0 THEN 'dinheiro' WHEN 1 THEN 'pix' WHEN 2 THEN 'credito' ELSE 'debito' END,
      0, 0,
      now() - ((28 - floor(i::float / 3)) || ' days')::interval - ((i % 12) || ' hours')::interval,
      now() - ((28 - floor(i::float / 3)) || ' days')::interval - ((i % 3)  || ' hours')::interval,
      v_caixa
    );

    INSERT INTO comanda_itens (comanda_id, produto_id, nome_produto, quantidade, preco_unitario, subtotal, status_item, modo)
    SELECT v_cmd, p.id, p.nome, (1 + (i % 3)), p.preco_venda, p.preco_venda * (1 + (i % 3)), 'concluido', 'local'
    FROM produtos p
    WHERE p.estabelecimento_id = v_estab
    ORDER BY md5(p.id::text || i::text)
    LIMIT 3;
  END LOOP;

  -- Recalcula valores das comandas (sem ambiguidade de variável)
  UPDATE comandas c
  SET
    valor_total = (SELECT COALESCE(SUM(ci.subtotal), 0) FROM comanda_itens ci WHERE ci.comanda_id = c.id),
    valor_pago  = (SELECT COALESCE(SUM(ci.subtotal), 0) FROM comanda_itens ci WHERE ci.comanda_id = c.id)
  WHERE c.estabelecimento_id = v_estab AND c.status = 'fechada' AND c.numero >= 3001;

  -- Atualiza caixa
  UPDATE caixas SET
    total_dinheiro = (SELECT COALESCE(SUM(c.valor_total),0) FROM comandas c WHERE c.caixa_id = v_caixa AND c.forma_pagamento = 'dinheiro' AND c.status = 'fechada'),
    total_pix      = (SELECT COALESCE(SUM(c.valor_total),0) FROM comandas c WHERE c.caixa_id = v_caixa AND c.forma_pagamento = 'pix'      AND c.status = 'fechada'),
    total_credito  = (SELECT COALESCE(SUM(c.valor_total),0) FROM comandas c WHERE c.caixa_id = v_caixa AND c.forma_pagamento = 'credito'  AND c.status = 'fechada'),
    total_debito   = (SELECT COALESCE(SUM(c.valor_total),0) FROM comandas c WHERE c.caixa_id = v_caixa AND c.forma_pagamento = 'debito'   AND c.status = 'fechada'),
    total_geral    = (SELECT COALESCE(SUM(c.valor_total),0) FROM comandas c WHERE c.caixa_id = v_caixa AND c.status = 'fechada')
  WHERE id = v_caixa;

  RAISE NOTICE 'Dados fictícios inseridos com sucesso!';
END $$;
