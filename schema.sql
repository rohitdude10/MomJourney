-- MomJourney schema. Run in Supabase > SQL Editor.
create table profiles (
  user_id uuid primary key references auth.users on delete cascade,
  name text, lmp date not null, due_date date not null,
  emergency_name text, emergency_phone text
);
create table appointments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  title text not null, kind text, at timestamptz not null, notes text
);
create table records (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  title text not null, category text not null default 'Other', file_path text, created_at timestamptz default now()
);
create table medicines (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  name text not null, dose text, times text not null, notes text
);
create table medicine_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  medicine_id uuid not null references medicines on delete cascade,
  taken_on date not null, slot text not null,
  unique (medicine_id, taken_on, slot)
);
create table journal (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  day date not null default current_date,
  mood text, sleep_hours numeric, water_glasses int, note text,
  activity_type text, activity_minutes int, activity_note text,
  unique (user_id, day)
);
create table checklist_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  label text not null, done boolean default false
);
create table partner_access (
  id uuid primary key default gen_random_uuid(),
  owner_user_id uuid not null default auth.uid() references auth.users on delete cascade,
  partner_user_id uuid not null references auth.users on delete cascade,
  can_appointments boolean not null default false,
  can_medication_reminders boolean not null default false,
  can_delivery_checklist boolean not null default false,
  can_emergency_contact boolean not null default false,
  can_medical_records boolean not null default false,
  can_journal boolean not null default false,
  shared_emergency_name text,
  shared_emergency_phone text,
  created_at timestamptz not null default now(),
  unique (owner_user_id, partner_user_id),
  check (owner_user_id <> partner_user_id)
);

-- Apply these additions to existing projects before using the latest app.
alter table records add column if not exists category text not null default 'Other';
alter table journal add column if not exists activity_type text;
alter table journal add column if not exists activity_minutes int;
alter table journal add column if not exists activity_note text;

-- Row Level Security: every user sees only their own rows
do $$
declare t text;
begin
  foreach t in array array['profiles','appointments','records','medicines','medicine_logs','journal','checklist_items']
  loop
    execute format('alter table %I enable row level security', t);
    execute format('create policy "own rows" on %I for all using (auth.uid() = user_id) with check (auth.uid() = user_id)', t);
  end loop;
end $$;

alter table partner_access enable row level security;
drop policy if exists "owners manage partner access" on partner_access;
create policy "owners manage partner access" on partner_access
  for all using (auth.uid() = owner_user_id) with check (auth.uid() = owner_user_id);
drop policy if exists "partners read access grants" on partner_access;
create policy "partners read access grants" on partner_access
  for select using (auth.uid() = partner_user_id);

drop policy if exists "partners read shared appointments" on appointments;
create policy "partners read shared appointments" on appointments for select using (
  exists (select 1 from partner_access a where a.owner_user_id = appointments.user_id
    and a.partner_user_id = auth.uid() and a.can_appointments)
);
drop policy if exists "partners read shared medicines" on medicines;
create policy "partners read shared medicines" on medicines for select using (
  exists (select 1 from partner_access a where a.owner_user_id = medicines.user_id
    and a.partner_user_id = auth.uid() and a.can_medication_reminders)
);
drop policy if exists "partners read shared records" on records;
create policy "partners read shared records" on records for select using (
  exists (select 1 from partner_access a where a.owner_user_id = records.user_id
    and a.partner_user_id = auth.uid() and a.can_medical_records)
);
drop policy if exists "partners read shared journal" on journal;
create policy "partners read shared journal" on journal for select using (
  exists (select 1 from partner_access a where a.owner_user_id = journal.user_id
    and a.partner_user_id = auth.uid() and a.can_journal)
);
drop policy if exists "partners read shared checklist" on checklist_items;
create policy "partners read shared checklist" on checklist_items for select using (
  exists (select 1 from partner_access a where a.owner_user_id = checklist_items.user_id
    and a.partner_user_id = auth.uid() and a.can_delivery_checklist)
);

-- Private storage bucket; files live under <user_id>/...
insert into storage.buckets (id, name, public) values ('records', 'records', false);
create policy "own files" on storage.objects for all
  using (bucket_id = 'records' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'records' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "partners read shared record files" on storage.objects;
create policy "partners read shared record files" on storage.objects for select using (
  bucket_id = 'records' and exists (
    select 1 from records r
    join partner_access a on a.owner_user_id = r.user_id
    where r.file_path = storage.objects.name
      and a.partner_user_id = auth.uid()
      and a.can_medical_records
  )
);
