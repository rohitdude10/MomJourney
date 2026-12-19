-- Run once in Supabase SQL Editor to enable account-ID-based, read-only sharing.
create table if not exists partner_access (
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
