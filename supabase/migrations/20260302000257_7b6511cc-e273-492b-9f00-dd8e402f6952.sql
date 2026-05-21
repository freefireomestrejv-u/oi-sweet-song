
SELECT cron.schedule(
  'limpar-storage-diario',
  '5 3 * * *',
  $$
  SELECT net.http_post(
    url:='https://thvyqjljhhpzkuytgznl.supabase.co/functions/v1/limpar-storage-diario',
    headers:='{"Content-Type": "application/json", "Authorization": "Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InRodnlxamxqaGhwemt1eXRnem5sIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzEyOTk5MzIsImV4cCI6MjA4Njg3NTkzMn0.6zOXgA4hGxwltNoXJGNUWM7QvsAlE6t-IZxTVZkeBBM"}'::jsonb,
    body:='{}'::jsonb
  ) AS request_id;
  $$
);
