-- AL KASB · step 8: reminders (daily study reminder + Friday review)
-- Safe to run more than once.

-- reminder settings on your profile
alter table public.profiles add column if not exists tz text default 'Asia/Dubai';
alter table public.profiles add column if not exists remind_daily boolean default true;
alter table public.profiles add column if not exists remind_friday boolean default true;

-- the notification keys: created by the server itself, never visible to the app
create table if not exists public.push_keys (
  id int primary key default 1 check (id = 1),
  public_key text not null,
  private_key text not null
);
alter table public.push_keys enable row level security;
revoke all on public.push_keys from anon, authenticated;

-- which reminders were already sent, so each one goes out only once a day
create table if not exists public.reminder_log (
  user_id uuid not null,
  kind text not null,
  day date not null,
  sent_at timestamptz default now(),
  primary key (user_id, kind, day)
);
alter table public.reminder_log enable row level security;
revoke all on public.reminder_log from anon, authenticated;

-- the server function needs to read and write these tables
grant usage on schema public to service_role;
grant select, insert, update, delete on all tables in schema public to service_role;

-- run the reminder check every 5 minutes
create extension if not exists pg_cron with schema pg_catalog;
create extension if not exists pg_net with schema extensions;
select cron.unschedule(jobid) from cron.job where jobname = 'alkasb-reminders';
select cron.schedule('alkasb-reminders', '*/5 * * * *', $job$
  select net.http_post(
    url := 'https://drvauvzrceuspfjbghra.supabase.co/functions/v1/reminders',
    headers := '{"Content-Type":"application/json"}'::jsonb,
    body := '{"run":true}'::jsonb
  );
$job$);
