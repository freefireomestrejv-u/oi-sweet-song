
DO $$
DECLARE
  v_estab UUID := 'abf434bb-f54f-4143-b634-c607d7513531';
  v_user  UUID := '7a63c34b-510e-4e00-92a3-d306ec59cf94';
  v_caixa UUID := 'ede1773d-04ad-4154-9d3a-5b783583f6d7';
  v_metodos TEXT[] := ARRAY['pix','credito','debito','dinheiro'];
  rec RECORD;
  v_metodo TEXT;
  i INT;
BEGIN

  -- 1) Inserir pagamentos para todas as comandas fechadas sem pagamento
  FOR rec IN
    SELECT c.id, c.valor_total, c.closed_at, c.criada_por
    FROM comandas c
    WHERE c.status = 'fechada'
      AND c.estabelecimento_id = v_estab
      AND NOT EXISTS (SELECT 1 FROM pagamentos p WHERE p.comanda_id = c.id)
  LOOP
    v_metodo := v_metodos[1 + (floor(random()*4))::int % 4];
    INSERT INTO pagamentos (id, comanda_id, estabelecimento_id, valor, metodo, registrado_por, criado_em)
    VALUES (
      gen_random_uuid(),
      rec.id,
      v_estab,
      rec.valor_total,
      v_metodo,
      rec.criada_por,
      COALESCE(rec.closed_at, now())
    );
  END LOOP;

  -- 2) Adicionar comandas grandes para fevereiro 2026 (mês atual) com valores altos
  FOR i IN 1..30 LOOP
    DECLARE
      v_comanda_id UUID := gen_random_uuid();
      v_valor NUMERIC := 3000 + (random() * 12000)::int; -- entre R$3.000 e R$15.000
      v_dia_offset INT := (i % 20); -- distribui nos dias de fevereiro
      v_data TIMESTAMPTZ := (date '2026-02-01' + (v_dia_offset || ' days')::interval + (random()*14 || ' hours')::interval)::timestamptz;
      v_num INT;
    BEGIN
      SELECT COALESCE(MAX(numero), 0) + 1 INTO v_num FROM comandas WHERE estabelecimento_id = v_estab;
      
      INSERT INTO comandas (id, numero, numero_diario, estabelecimento_id, criada_por, status, status_producao, status_pagamento, valor_total, valor_pago, caixa_id, created_at, closed_at, forma_pagamento)
      VALUES (
        v_comanda_id, v_num, v_num, v_estab, v_user,
        'fechada', 'concluido', 'pago',
        v_valor, v_valor, v_caixa,
        v_data, v_data + interval '45 minutes',
        v_metodos[1 + (floor(random()*4))::int % 4]
      );
      
      INSERT INTO pagamentos (id, comanda_id, estabelecimento_id, valor, metodo, registrado_por, criado_em)
      VALUES (
        gen_random_uuid(), v_comanda_id, v_estab, v_valor,
        v_metodos[1 + (floor(random()*4))::int % 4],
        v_user, v_data + interval '45 minutes'
      );
    END;
  END LOOP;

  -- 3) Adicionar mais comandas menores distribuídas no mês atual (fevereiro 2026)
  FOR i IN 1..50 LOOP
    DECLARE
      v_comanda_id UUID := gen_random_uuid();
      v_valor NUMERIC := 150 + (random() * 850)::int; -- entre R$150 e R$1.000
      v_dia_offset INT := (i % 19);
      v_data TIMESTAMPTZ := (date '2026-02-01' + (v_dia_offset || ' days')::interval + (random()*16 || ' hours')::interval)::timestamptz;
      v_num INT;
    BEGIN
      SELECT COALESCE(MAX(numero), 0) + 1 INTO v_num FROM comandas WHERE estabelecimento_id = v_estab;
      
      INSERT INTO comandas (id, numero, numero_diario, estabelecimento_id, criada_por, status, status_producao, status_pagamento, valor_total, valor_pago, caixa_id, created_at, closed_at, forma_pagamento)
      VALUES (
        v_comanda_id, v_num, v_num, v_estab, v_user,
        'fechada', 'concluido', 'pago',
        v_valor, v_valor, v_caixa,
        v_data, v_data + interval '30 minutes',
        v_metodos[1 + (floor(random()*4))::int % 4]
      );
      
      INSERT INTO pagamentos (id, comanda_id, estabelecimento_id, valor, metodo, registrado_por, criado_em)
      VALUES (
        gen_random_uuid(), v_comanda_id, v_estab, v_valor,
        v_metodos[1 + (floor(random()*4))::int % 4],
        v_user, v_data + interval '30 minutes'
      );
    END;
  END LOOP;

  -- 4) Adicionar dados do mês anterior (janeiro 2026) para comparativo no gráfico
  FOR i IN 1..40 LOOP
    DECLARE
      v_comanda_id UUID := gen_random_uuid();
      v_valor NUMERIC := 200 + (random() * 2000)::int;
      v_dia_offset INT := (i % 30);
      v_data TIMESTAMPTZ := (date '2026-01-01' + (v_dia_offset || ' days')::interval + (random()*14 || ' hours')::interval)::timestamptz;
      v_num INT;
    BEGIN
      SELECT COALESCE(MAX(numero), 0) + 1 INTO v_num FROM comandas WHERE estabelecimento_id = v_estab;
      
      INSERT INTO comandas (id, numero, numero_diario, estabelecimento_id, criada_por, status, status_producao, status_pagamento, valor_total, valor_pago, caixa_id, created_at, closed_at, forma_pagamento)
      VALUES (
        v_comanda_id, v_num, v_num, v_estab, v_user,
        'fechada', 'concluido', 'pago',
        v_valor, v_valor, v_caixa,
        v_data, v_data + interval '30 minutes',
        v_metodos[1 + (floor(random()*4))::int % 4]
      );
      
      INSERT INTO pagamentos (id, comanda_id, estabelecimento_id, valor, metodo, registrado_por, criado_em)
      VALUES (
        gen_random_uuid(), v_comanda_id, v_estab, v_valor,
        v_metodos[1 + (floor(random()*4))::int % 4],
        v_user, v_data + interval '30 minutes'
      );
    END;
  END LOOP;

  -- 5) Atualizar total do caixa
  UPDATE caixas SET
    total_geral = (SELECT COALESCE(SUM(valor),0) FROM pagamentos WHERE estabelecimento_id = v_estab),
    total_pix = (SELECT COALESCE(SUM(valor),0) FROM pagamentos WHERE estabelecimento_id = v_estab AND metodo = 'pix'),
    total_credito = (SELECT COALESCE(SUM(valor),0) FROM pagamentos WHERE estabelecimento_id = v_estab AND metodo = 'credito'),
    total_debito = (SELECT COALESCE(SUM(valor),0) FROM pagamentos WHERE estabelecimento_id = v_estab AND metodo = 'debito'),
    total_dinheiro = (SELECT COALESCE(SUM(valor),0) FROM pagamentos WHERE estabelecimento_id = v_estab AND metodo = 'dinheiro')
  WHERE id = v_caixa;

END $$;
