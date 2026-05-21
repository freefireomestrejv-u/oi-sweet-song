
-- =============================================
-- 1. Atualizar totais da comanda ao inserir/atualizar/deletar itens
-- =============================================
CREATE OR REPLACE FUNCTION public.atualizar_totais_comanda()
RETURNS TRIGGER AS $$
BEGIN
  -- Usar o comanda_id relevante (NEW para insert/update, OLD para delete)
  PERFORM public._recalcular_comanda(COALESCE(NEW.comanda_id, OLD.comanda_id));
  RETURN COALESCE(NEW, OLD);
END;
$$ LANGUAGE plpgsql SET search_path = public;

CREATE OR REPLACE FUNCTION public._recalcular_comanda(p_comanda_id UUID)
RETURNS VOID AS $$
BEGIN
  UPDATE public.comandas SET
    total_presencial = COALESCE((
      SELECT SUM(subtotal) FROM public.comanda_itens
      WHERE comanda_id = p_comanda_id AND tipo_area = 'presencial'
    ), 0),
    total_viagem = COALESCE((
      SELECT SUM(subtotal) FROM public.comanda_itens
      WHERE comanda_id = p_comanda_id AND tipo_area = 'viagem'
    ), 0),
    total_geral = COALESCE((
      SELECT SUM(subtotal) FROM public.comanda_itens
      WHERE comanda_id = p_comanda_id
    ), 0)
  WHERE id = p_comanda_id;
END;
$$ LANGUAGE plpgsql SET search_path = public;

CREATE TRIGGER trg_atualizar_totais_comanda_insert
AFTER INSERT ON public.comanda_itens
FOR EACH ROW EXECUTE FUNCTION public.atualizar_totais_comanda();

CREATE TRIGGER trg_atualizar_totais_comanda_update
AFTER UPDATE ON public.comanda_itens
FOR EACH ROW EXECUTE FUNCTION public.atualizar_totais_comanda();

CREATE TRIGGER trg_atualizar_totais_comanda_delete
AFTER DELETE ON public.comanda_itens
FOR EACH ROW EXECUTE FUNCTION public.atualizar_totais_comanda();

-- =============================================
-- 2. Baixa automática de estoque ao fechar comanda
-- =============================================
CREATE OR REPLACE FUNCTION public.baixa_estoque_ao_fechar_comanda()
RETURNS TRIGGER AS $$
BEGIN
  -- Só executa quando status muda para 'fechada'
  IF NEW.status = 'fechada' AND OLD.status = 'aberta' THEN
    -- Registrar data_fechamento
    NEW.data_fechamento := now();
    
    -- Criar movimentação de venda para cada item da comanda
    INSERT INTO public.movimentacoes_estoque (produto_id, tipo, quantidade, usuario_id, observacao)
    SELECT 
      ci.produto_id,
      'venda',
      ci.quantidade,
      NEW.usuario_responsavel_id,
      'Venda automática - Comanda #' || LEFT(NEW.id::text, 8)
    FROM public.comanda_itens ci
    WHERE ci.comanda_id = NEW.id;
  END IF;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = public;

CREATE TRIGGER trg_baixa_estoque_fechar_comanda
BEFORE UPDATE ON public.comandas
FOR EACH ROW EXECUTE FUNCTION public.baixa_estoque_ao_fechar_comanda();

-- =============================================
-- 3. Cálculo automático de valor_total_custo nas perdas
-- =============================================
CREATE OR REPLACE FUNCTION public.calcular_custo_perda()
RETURNS TRIGGER AS $$
BEGIN
  NEW.valor_total_custo := NEW.quantidade * COALESCE((
    SELECT preco_custo FROM public.produtos WHERE id = NEW.produto_id
  ), 0);
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = public;

CREATE TRIGGER trg_calcular_custo_perda
BEFORE INSERT OR UPDATE ON public.perdas
FOR EACH ROW EXECUTE FUNCTION public.calcular_custo_perda();

-- =============================================
-- 4. Movimentação automática de estoque ao registrar perda
-- =============================================
CREATE OR REPLACE FUNCTION public.movimentar_estoque_perda()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.movimentacoes_estoque (produto_id, tipo, quantidade, usuario_id, observacao)
  VALUES (
    NEW.produto_id,
    'perda',
    NEW.quantidade,
    NEW.usuario_registro_id,
    'Perda registrada - ' || COALESCE(NEW.motivo, 'Sem motivo')
  );
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = public;

CREATE TRIGGER trg_movimentar_estoque_perda
AFTER INSERT ON public.perdas
FOR EACH ROW EXECUTE FUNCTION public.movimentar_estoque_perda();
