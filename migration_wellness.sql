-- Run once in Supabase SQL Editor for projects created before activity tracking
-- and report categories were added.
alter table records add column if not exists category text not null default 'Other';
alter table journal add column if not exists activity_type text;
alter table journal add column if not exists activity_minutes int;
alter table journal add column if not exists activity_note text;
