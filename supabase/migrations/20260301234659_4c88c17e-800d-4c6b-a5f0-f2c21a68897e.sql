SELECT cron.schedule(
  'arquivar-itens-diarios',
  '0 3 * * *',
  $$SELECT public.arquivar_itens_diarios()$$
);