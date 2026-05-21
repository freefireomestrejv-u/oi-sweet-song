-- Create a function that auto-closes cycles for all eligible establishments
-- Called by the daily cron edge function
CREATE OR REPLACE FUNCTION public.auto_fechar_ciclos_vencidos()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_hoje date;
  v_rec RECORD;
  v_result jsonb;
  v_fechados integer := 0;
  v_erros integer := 0;
BEGIN
  -- Use Brasilia timezone
  v_hoje := (now() AT TIME ZONE 'America/Sao_Paulo')::date;

  -- Find all establishments where:
  -- 1. Today is their closing day (dia_fechamento)
  -- 2. They have a plan with historico_financeiro module (Crescimento+)
  -- 3. The cycle hasn't been closed yet for this period
  FOR v_rec IN
    SELECT 
      cf.estabelecimento_id,
      cf.dia_fechamento,
      COALESCE(e.parent_id, e.id) AS root_id
    FROM configuracoes_financeiras cf
    JOIN estabelecimentos e ON e.id = cf.estabelecimento_id
    JOIN assinaturas a ON a.estabelecimento_id = COALESCE(e.parent_id, e.id) AND a.status = 'ativa'
    JOIN planos p ON p.id = a.plano_id
    WHERE cf.dia_fechamento = EXTRACT(DAY FROM v_hoje)
      AND 'historico_financeiro' = ANY(p.modulos_permitidos)
  LOOP
    BEGIN
      -- Calculate cycle dates for this establishment
      -- The cycle that just ended: from dia_fechamento of previous month to yesterday
      DECLARE
        v_inicio date;
        v_fim date;
        v_last_day_prev integer;
        v_dia_clamped integer;
      BEGIN
        -- Cycle started on dia_fechamento of previous month
        v_last_day_prev := (date_trunc('month', v_hoje) - interval '1 day')::date - date_trunc('month', date_trunc('month', v_hoje) - interval '1 day')::date + 1;
        v_dia_clamped := LEAST(v_rec.dia_fechamento, v_last_day_prev);
        v_inicio := (date_trunc('month', v_hoje) - interval '1 month')::date + (v_dia_clamped - 1);
        v_fim := v_hoje - 1; -- yesterday

        -- Skip if cycle already closed
        IF NOT EXISTS (
          SELECT 1 FROM historico_ciclos
          WHERE estabelecimento_id = v_rec.estabelecimento_id
            AND data_inicio = v_inicio AND data_fim = v_fim
        ) THEN
          -- Call existing fechar_ciclo_mensal
          SELECT fechar_ciclo_mensal(
            v_rec.estabelecimento_id,
            v_inicio,
            v_fim
          ) INTO v_result;

          IF (v_result->>'sucesso')::boolean THEN
            v_fechados := v_fechados + 1;
          ELSE
            v_erros := v_erros + 1;
          END IF;
        END IF;
      END;
    EXCEPTION WHEN OTHERS THEN
      v_erros := v_erros + 1;
    END;
  END LOOP;

  RETURN jsonb_build_object(
    'fechados', v_fechados,
    'erros', v_erros,
    'data', v_hoje::text
  );
END;
$$;