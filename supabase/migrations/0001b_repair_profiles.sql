-- Defensive repair: the `profiles` table was, at some point, recreated
-- (e.g. via the Table Editor's "New Table" wizard) with the wrong shape —
-- missing its `id` primary key entirely, which silently dropped the
-- `audits.inspector_id` foreign key that pointed at it too (a `drop table`
-- cascades to constraints on OTHER tables that reference it). This is why
-- migration 0004 fails with "column \"id\" referenced in foreign key
-- constraint does not exist" — there's nothing wrong with 0004 itself, the
-- table it points at is just malformed.
--
-- Fully idempotent — only acts if `profiles.id` is actually missing, so
-- it's safe to run on a correctly-shaped project too (a no-op there).
do $$
begin
  if not exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'profiles' and column_name = 'id'
  ) then
    drop table if exists profiles cascade;

    create table profiles (
      id uuid primary key references auth.users(id) on delete cascade,
      full_name text not null,
      created_at timestamptz not null default now()
    );

    alter table profiles enable row level security;

    create policy "read all profiles" on profiles for select
      using (auth.role() = 'authenticated');
    create policy "update own profile" on profiles for update
      using (auth.uid() = id);
    create policy "insert own profile" on profiles for insert
      with check (auth.uid() = id);
  end if;
end $$;

-- Re-seed a profile row for every existing auth user (safe/no-op if already
-- present). Uses the part of their email before '@' as a starter display
-- name — edit it anytime in the Table Editor.
insert into profiles (id, full_name)
select id, coalesce(nullif(split_part(email, '@', 1), ''), 'Auditor')
from auth.users
on conflict (id) do nothing;

-- Restore audits.inspector_id -> profiles.id if that link got cascaded away
-- when profiles was recreated. Only existing audits at risk of violating
-- this are ones with an inspector_id that isn't a real profiles.id — since
-- there's only ever been the one inspector account, this should apply
-- cleanly.
do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'audits'::regclass and confrelid = 'profiles'::regclass
  ) then
    alter table audits
      add constraint audits_inspector_id_fkey
      foreign key (inspector_id) references profiles(id);
  end if;
end $$;
