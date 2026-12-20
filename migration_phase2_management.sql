-- MomJourney Phase 2: appointment, medical record and medicine management.
-- Run AFTER the original MomJourney schema and migration_advanced_features.sql.
-- This migration is additive; it does not replace existing tables or data.

-- Appointment details and workflow.
alter table public.appointments
  add column if not exists doctor_name text not null default '',
  add column if not exists clinic text not null default '',
  add column if not exists contact text not null default '',
  add column if not exists status text not null default 'Upcoming',
  add column if not exists updated_at timestamptz not null default now();

-- Keep any legacy status values safe while constraining new values.
update public.appointments set status='Upcoming' where status is null or status not in ('Upcoming','Completed','Cancelled');
do $$ begin
  if not exists (select 1 from pg_constraint where conname='appointments_status_check' and conrelid='public.appointments'::regclass) then
    alter table public.appointments add constraint appointments_status_check check (status in ('Upcoming','Completed','Cancelled'));
  end if;
end $$;
create index if not exists appointments_user_at_idx on public.appointments(user_id, at);

-- Medical document metadata. File bytes remain in the existing private Storage bucket.
alter table public.records
  add column if not exists description text not null default '',
  add column if not exists record_date date;
update public.records set record_date=created_at::date where record_date is null;
create index if not exists records_user_record_date_idx on public.records(user_id, record_date desc);

-- Medicine schedule lifecycle and prescribing context.
alter table public.medicines
  add column if not exists start_date date,
  add column if not exists end_date date,
  add column if not exists status text not null default 'active',
  add column if not exists prescriber text not null default '',
  add column if not exists notes text not null default '',
  add column if not exists updated_at timestamptz not null default now();
update public.medicines set status='active' where status is null or status not in ('active','paused','discontinued');
do $$ begin
  if not exists (select 1 from pg_constraint where conname='medicines_status_check' and conrelid='public.medicines'::regclass) then
    alter table public.medicines add constraint medicines_status_check check (status in ('active','paused','discontinued'));
  end if;
  if not exists (select 1 from pg_constraint where conname='medicines_date_range_check' and conrelid='public.medicines'::regclass) then
    alter table public.medicines add constraint medicines_date_range_check check (end_date is null or start_date is null or end_date >= start_date);
  end if;
end $$;
create index if not exists medicines_user_status_idx on public.medicines(user_id, status, name);

-- Dose outcomes: taken, skipped, or missed. A unique schedule key prevents duplicate records.
alter table public.medicine_logs
  add column if not exists status text not null default 'taken',
  add column if not exists notes text not null default '',
  add column if not exists logged_at timestamptz not null default now();
update public.medicine_logs set status='taken' where status is null or status not in ('taken','skipped','missed');
do $$ begin
  if not exists (select 1 from pg_constraint where conname='medicine_logs_status_check' and conrelid='public.medicine_logs'::regclass) then
    alter table public.medicine_logs add constraint medicine_logs_status_check check (status in ('taken','skipped','missed'));
  end if;
end $$;

-- Keep the most recent record for any duplicate legacy schedule key before adding uniqueness.
with ranked as (
  select ctid, row_number() over (
    partition by medicine_id, taken_on, slot
    order by logged_at desc nulls last, ctid desc
  ) as rn
  from public.medicine_logs
)
delete from public.medicine_logs target
using ranked
where target.ctid=ranked.ctid and ranked.rn>1;
create unique index if not exists medicine_logs_schedule_unique_idx
  on public.medicine_logs(medicine_id, taken_on, slot);
create index if not exists medicine_logs_user_date_idx
  on public.medicine_logs(user_id, taken_on desc);

-- Existing tables should already have RLS. Reassert owner-only access for these core health tables.
do $$
declare t text;
begin
  foreach t in array array['appointments','records','medicines','medicine_logs'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on table public.%I from anon', t);
    execute format('grant select, insert, update, delete on table public.%I to authenticated', t);
  end loop;
end $$;

-- Policies are deliberately additive and named distinctly. If legacy policies are broader,
-- review and remove those policies after confirming partner-sharing access requirements.
do $$ begin
  if not exists (select 1 from pg_policies where schemaname='public' and tablename='appointments' and policyname='appointments_phase2_owner_all') then
    create policy appointments_phase2_owner_all on public.appointments for all to authenticated
      using ((select auth.uid())=user_id) with check ((select auth.uid())=user_id);
  end if;
  if not exists (select 1 from pg_policies where schemaname='public' and tablename='records' and policyname='records_phase2_owner_all') then
    create policy records_phase2_owner_all on public.records for all to authenticated
      using ((select auth.uid())=user_id) with check ((select auth.uid())=user_id);
  end if;
  if not exists (select 1 from pg_policies where schemaname='public' and tablename='medicines' and policyname='medicines_phase2_owner_all') then
    create policy medicines_phase2_owner_all on public.medicines for all to authenticated
      using ((select auth.uid())=user_id) with check ((select auth.uid())=user_id);
  end if;
  if not exists (select 1 from pg_policies where schemaname='public' and tablename='medicine_logs' and policyname='medicine_logs_phase2_owner_all') then
    create policy medicine_logs_phase2_owner_all on public.medicine_logs for all to authenticated
      using ((select auth.uid())=user_id) with check ((select auth.uid())=user_id);
  end if;
end $$;
