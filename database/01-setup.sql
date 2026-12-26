-- AL KASB · database setup (run once in Supabase → SQL Editor)
-- Every table belongs to the signed-in user only (row level security).

create table if not exists public.profiles (
  user_id      uuid primary key default auth.uid() references auth.users on delete cascade,
  name         text default 'Khalifa',
  ready_by     date default '2027-09-01',
  graduation   date default '2027-12-31',
  weekly_goal_min int default 300,
  reminder_time time default '21:00',
  weights      jsonb default '{"skills":50,"projects":20,"cert":15,"career":15}',
  exam_mode    boolean default false,
  updated_at   timestamptz default now(),
  deleted      boolean default false
);

do $$
declare t text;
begin
  -- shared columns for every list table
  foreach t in array array['skills','stages','topics','resources','notes','sessions','day_tasks',
                           'schedule_blocks','exams','projects','certificates','career_items','push_subs']
  loop
    execute format('create table if not exists public.%I (
      id uuid primary key default gen_random_uuid(),
      user_id uuid not null default auth.uid() references auth.users on delete cascade,
      created_at timestamptz default now(),
      updated_at timestamptz default now(),
      deleted boolean default false)', t);
  end loop;
end $$;

alter table public.skills
  add column if not exists name text,
  add column if not exists color text,
  add column if not exists icon text,
  add column if not exists focus_start date,
  add column if not exists focus_end date,
  add column if not exists level text default 'Beginner',
  add column if not exists target text default 'Job-ready',
  add column if not exists priority smallint default 2,
  add column if not exists why text,
  add column if not exists sort int default 0,
  add column if not exists archived boolean default false;

alter table public.stages
  add column if not exists skill_id uuid,
  add column if not exists title text,
  add column if not exists done_when text,
  add column if not exists challenge_passed boolean default false,
  add column if not exists sort int default 0;

alter table public.topics
  add column if not exists skill_id uuid,
  add column if not exists stage_id uuid,
  add column if not exists title text,
  add column if not exists est_min int default 45,
  add column if not exists done boolean default false,
  add column if not exists done_at timestamptz,
  add column if not exists sort int default 0;

alter table public.resources
  add column if not exists skill_id uuid,
  add column if not exists topic_id uuid,
  add column if not exists title text,
  add column if not exists source text,
  add column if not exists url text,
  add column if not exists kind text default 'video',
  add column if not exists duration text,
  add column if not exists done boolean default false;

alter table public.notes
  add column if not exists skill_id uuid,
  add column if not exists topic_id uuid,
  add column if not exists body text;

alter table public.sessions
  add column if not exists skill_id uuid,
  add column if not exists topic_id uuid,
  add column if not exists title text,
  add column if not exists started_at timestamptz,
  add column if not exists minutes int,
  add column if not exists learned text,
  add column if not exists difficulty smallint;

alter table public.day_tasks
  add column if not exists day date,
  add column if not exists skill_id uuid,
  add column if not exists topic_id uuid,
  add column if not exists title text,
  add column if not exists minutes int,
  add column if not exists status text default 'todo',
  add column if not exists sort int default 0;

alter table public.schedule_blocks
  add column if not exists kind text,
  add column if not exists label text,
  add column if not exists weekday smallint,
  add column if not exists start_time time,
  add column if not exists end_time time;

alter table public.exams
  add column if not exists title text,
  add column if not exists start_date date,
  add column if not exists end_date date;

alter table public.projects
  add column if not exists skill_id uuid,
  add column if not exists title text,
  add column if not exists description text,
  add column if not exists due date,
  add column if not exists status smallint default 0,
  add column if not exists cover_path text,
  add column if not exists link text;

alter table public.certificates
  add column if not exists title text,
  add column if not exists target date,
  add column if not exists progress int default 0,
  add column if not exists passed boolean default false,
  add column if not exists optional boolean default false;

alter table public.career_items
  add column if not exists title text,
  add column if not exists done boolean default false,
  add column if not exists sort int default 0;

alter table public.push_subs
  add column if not exists endpoint text unique,
  add column if not exists sub jsonb;

-- Privacy: each user sees and changes only their own rows
do $$
declare t text;
begin
  foreach t in array array['profiles','skills','stages','topics','resources','notes','sessions','day_tasks',
                           'schedule_blocks','exams','projects','certificates','career_items','push_subs']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists own_rows on public.%I', t);
    execute format('create policy own_rows on public.%I for all to authenticated
                    using (user_id = auth.uid()) with check (user_id = auth.uid())', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('create index if not exists %I on public.%I (user_id, updated_at)', t || '_sync_idx', t);
  end loop;
end $$;
