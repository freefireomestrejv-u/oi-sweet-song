
-- =============================================
-- Função SECURITY DEFINER para criar estabelecimento + usuario
-- automaticamente quando um novo usuário se cadastra via Supabase Auth.
-- Usa raw_user_meta_data para pegar o nome informado no cadastro.
-- =============================================

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
DECLARE
  new_estab_id UUID;
  user_nome TEXT;
BEGIN
  user_nome := COALESCE(NEW.raw_user_meta_data->>'nome', NEW.raw_user_meta_data->>'name', split_part(NEW.email, '@', 1));

  -- Criar novo estabelecimento
  INSERT INTO public.estabelecimentos (nome)
  VALUES (user_nome || '''s Estabelecimento')
  RETURNING id INTO new_estab_id;

  -- Criar registro na tabela usuarios
  INSERT INTO public.usuarios (auth_user_id, estabelecimento_id, nome, email, tipo, ativo)
  VALUES (NEW.id, new_estab_id, user_nome, NEW.email, 'admin', true);

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- Trigger no auth.users (on insert)
CREATE TRIGGER on_auth_user_created
AFTER INSERT ON auth.users
FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();
