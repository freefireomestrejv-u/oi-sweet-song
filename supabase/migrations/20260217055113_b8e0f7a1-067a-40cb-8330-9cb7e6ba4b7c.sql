
-- Fix auto_criar_estoque to bypass RLS using SECURITY DEFINER
CREATE OR REPLACE FUNCTION public.auto_criar_estoque()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.estoque (produto_id, quantidade_atual)
  VALUES (NEW.id, 0);
  RETURN NEW;
END;
$$;
