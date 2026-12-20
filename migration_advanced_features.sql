-- MomJourney advanced features (additive migration)
-- Run in Supabase SQL Editor after the original schema and existing migrations.

create table if not exists public.symptom_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  symptom text not null check (char_length(symptom) between 1 and 100),
  severity smallint not null default 1 check (severity between 1 and 3),
  logged_on date not null default current_date,
  notes text not null default '',
  created_at timestamptz not null default now()
);

create table if not exists public.health_metrics (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  metric_type text not null check (metric_type in ('weight','blood_pressure','blood_glucose','other')),
  value text not null check (char_length(value) between 1 and 60),
  unit text not null default '',
  measured_on date not null default current_date,
  notes text not null default '',
  created_at timestamptz not null default now()
);

create table if not exists public.consultation_questions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  question text not null check (char_length(question) between 1 and 300),
  is_done boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.meal_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  eaten_on date not null default current_date,
  meal_type text not null check (meal_type in ('Breakfast','Lunch','Dinner','Snack')),
  meal_name text not null check (char_length(meal_name) between 1 and 160),
  notes text not null default '',
  created_at timestamptz not null default now()
);

create table if not exists public.pregnancy_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 120),
  event_type text not null default 'personal',
  event_date date not null default current_date,
  notes text not null default '',
  created_at timestamptz not null default now()
);

create table if not exists public.baby_profiles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique default auth.uid() references auth.users(id) on delete cascade,
  name text not null default '',
  date_of_birth date,
  notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.baby_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  log_type text not null check (log_type in ('feeding','diaper','sleep','vaccination','appointment','note')),
  logged_at timestamptz not null default now(),
  detail text not null check (char_length(detail) between 1 and 240),
  notes text not null default '',
  created_at timestamptz not null default now()
);

create table if not exists public.birth_preferences (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique default auth.uid() references auth.users(id) on delete cascade,
  preferences jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

create table if not exists public.hospital_bag_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  category text not null default 'Other',
  label text not null check (char_length(label) between 1 and 120),
  packed boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.partner_tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  task text not null check (char_length(task) between 1 and 160),
  assigned_to text not null default 'Me',
  due_on date,
  is_done boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists symptom_logs_user_date_idx on public.symptom_logs(user_id, logged_on desc);
create index if not exists health_metrics_user_date_idx on public.health_metrics(user_id, measured_on desc);
create index if not exists consultation_questions_user_created_idx on public.consultation_questions(user_id, created_at desc);
create index if not exists meal_logs_user_date_idx on public.meal_logs(user_id, eaten_on desc);
create index if not exists pregnancy_events_user_date_idx on public.pregnancy_events(user_id, event_date desc);
create index if not exists baby_logs_user_time_idx on public.baby_logs(user_id, logged_at desc);
create index if not exists hospital_bag_user_category_idx on public.hospital_bag_items(user_id, category);
create index if not exists partner_tasks_user_due_idx on public.partner_tasks(user_id, due_on);

-- Explicit per-user CRUD policies. These new tables are private to the owner.
do $$
declare t text;
begin
  foreach t in array array['symptom_logs','health_metrics','consultation_questions','meal_logs','pregnancy_events','baby_profiles','baby_logs','birth_preferences','hospital_bag_items','partner_tasks'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on table public.%I from anon', t);
    execute format('grant select, insert, update, delete on table public.%I to authenticated', t);
    execute format('drop policy if exists %I on public.%I', t || '_owner_select', t);
    execute format('drop policy if exists %I on public.%I', t || '_owner_insert', t);
    execute format('drop policy if exists %I on public.%I', t || '_owner_update', t);
    execute format('drop policy if exists %I on public.%I', t || '_owner_delete', t);
    execute format('create policy %I on public.%I for select to authenticated using ((select auth.uid()) = user_id)', t || '_owner_select', t);
    execute format('create policy %I on public.%I for insert to authenticated with check ((select auth.uid()) = user_id)', t || '_owner_insert', t);
    execute format('create policy %I on public.%I for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id)', t || '_owner_update', t);
    execute format('create policy %I on public.%I for delete to authenticated using ((select auth.uid()) = user_id)', t || '_owner_delete', t);
  end loop;
end $$;
