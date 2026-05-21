-- Enable required extensions for cron scheduling
CREATE EXTENSION IF NOT EXISTS pg_cron;
CREATE EXTENSION IF NOT EXISTS pg_net;

-- Schedule daily insight generation at midnight Brasília (03:00 UTC)
SELECT cron.schedule(
  'daily-insight-midnight',
  '0 3 * * *',
  $$
  SELECT
    net.http_post(
        url:='https://thvyqjljhhpzkuytgznl.supabase.co/functions/v1/daily-insight',
        headers:='{"Content-Type": "application/json", "Authorization": "Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InRodnlxamxqaGhwemt1eXRnem5sIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzEyOTk5MzIsImV4cCI6MjA4Njg3NTkzMn0.6zOXgA4hGxwltNoXJGNUWM7QvsAlE6t-IZxTVZkeBBM"}'::jsonb,
        body:='{"source": "cron"}'::jsonb
    ) as request_id;
  $$
);
