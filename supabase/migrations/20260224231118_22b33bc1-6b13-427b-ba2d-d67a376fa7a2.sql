
-- Drop all conflicting date-signature overloads, keeping only the text versions (which include vendas_rapidas)

-- get_relatorio_resumo: drop the 2-arg date version and 3-arg date version
DROP FUNCTION IF EXISTS public.get_relatorio_resumo(date, date);
DROP FUNCTION IF EXISTS public.get_relatorio_resumo(date, date, uuid);

-- get_relatorio_produtos: drop date versions
DROP FUNCTION IF EXISTS public.get_relatorio_produtos(date, date);
DROP FUNCTION IF EXISTS public.get_relatorio_produtos(date, date, uuid);

-- get_relatorio_atendentes: drop date versions
DROP FUNCTION IF EXISTS public.get_relatorio_atendentes(date, date);
DROP FUNCTION IF EXISTS public.get_relatorio_atendentes(date, date, uuid);

-- get_relatorio_pagamentos: drop date versions
DROP FUNCTION IF EXISTS public.get_relatorio_pagamentos(date, date);
DROP FUNCTION IF EXISTS public.get_relatorio_pagamentos(date, date, uuid);
