-- 1. Enable the Network extension so the database can make HTTP requests
CREATE EXTENSION IF NOT EXISTS pg_net;

-- 2. Create the Cron Job (The Alarm Clock)
-- '*/15 * * * *' means "Run every 15 minutes"
SELECT cron.schedule(
  'send-appointment-reminders-job',
  '*/15 * * * *',
  $$
  SELECT net.http_post(
      url:='https://okkoeyytdxbxvvqnyqdp.supabase.co/functions/v1/send-reminders',
      headers:=jsonb_build_object(
        'Content-Type', 'application/json',
        'Authorization', 'Bearer REPLACE_WITH_REAL_KEY_IN_DASHBOARD'
      )
  );
  $$
);