-- Outlet Inspection Checklist — initial schema
-- Run this against a fresh Supabase project (SQL editor or `supabase db push`).

create extension if not exists "pgcrypto";

-- Auditors (mirrors auth.users 1:1)
create table if not exists profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null,
  created_at timestamptz not null default now()
);

create table if not exists outlets (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  name text,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists audits (
  id uuid primary key,
  outlet_id uuid not null references outlets(id),
  inspector_id uuid not null references profiles(id),
  inspection_date date not null,
  pic_on_duty text,
  checklist_version text not null default 'LS-OPS-INS-01-R01',
  status text not null default 'draft' check (status in ('draft', 'submitted')),
  items_checked int not null default 0,
  items_ok int not null default 0,
  items_failed int not null default 0,
  pass_rate numeric(5, 2),
  overall_result text check (overall_result in ('pass', 'fail')),
  general_remarks text,
  inspected_by_name text,
  inspected_by_signature_path text,
  inspected_at timestamptz,
  verified_by_name text,
  verified_by_signature_path text,
  verified_at timestamptz,
  client_updated_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists audit_items (
  id uuid primary key,
  audit_id uuid not null references audits(id) on delete cascade,
  item_key text not null,
  section_key text not null,
  subsection_key text not null,
  status text check (status in ('ok', 'fail', 'na')),
  remarks text,
  unique (audit_id, item_key)
);

create table if not exists audit_findings (
  id uuid primary key,
  audit_id uuid not null references audits(id) on delete cascade,
  photo_path text,
  finding_title text not null,
  area_location text,
  observation text,
  required_action text,
  pic_responsible text,
  target_date date,
  rectified boolean not null default false,
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);

create index if not exists audits_outlet_idx on audits(outlet_id);
create index if not exists audits_inspector_idx on audits(inspector_id);
create index if not exists audit_items_audit_idx on audit_items(audit_id);
create index if not exists audit_findings_audit_idx on audit_findings(audit_id);

-- Keep updated_at fresh on audits
create or replace function set_updated_at()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

drop trigger if exists audits_set_updated_at on audits;
create trigger audits_set_updated_at
  before update on audits
  for each row execute function set_updated_at();

-- Row Level Security — simple "trusted staff" model.
-- A handful of known, trusted inspectors; any authenticated user may read/write everything.
alter table profiles enable row level security;
alter table outlets enable row level security;
alter table audits enable row level security;
alter table audit_items enable row level security;
alter table audit_findings enable row level security;

drop policy if exists "authenticated full access" on outlets;
create policy "authenticated full access" on outlets for all
  using (auth.role() = 'authenticated') with check (auth.role() = 'authenticated');

drop policy if exists "authenticated full access" on audits;
create policy "authenticated full access" on audits for all
  using (auth.role() = 'authenticated') with check (auth.role() = 'authenticated');

drop policy if exists "authenticated full access" on audit_items;
create policy "authenticated full access" on audit_items for all
  using (auth.role() = 'authenticated') with check (auth.role() = 'authenticated');

drop policy if exists "authenticated full access" on audit_findings;
create policy "authenticated full access" on audit_findings for all
  using (auth.role() = 'authenticated') with check (auth.role() = 'authenticated');

drop policy if exists "read all profiles" on profiles;
create policy "read all profiles" on profiles for select
  using (auth.role() = 'authenticated');

drop policy if exists "update own profile" on profiles;
create policy "update own profile" on profiles for update
  using (auth.uid() = id);

drop policy if exists "insert own profile" on profiles;
create policy "insert own profile" on profiles for insert
  with check (auth.uid() = id);

-- Storage buckets: create as PRIVATE. Run once (idempotent).
insert into storage.buckets (id, name, public)
values ('photos', 'photos', false)
on conflict (id) do nothing;

insert into storage.buckets (id, name, public)
values ('signatures', 'signatures', false)
on conflict (id) do nothing;

drop policy if exists "authenticated full access photos" on storage.objects;
create policy "authenticated full access photos" on storage.objects for all
  using (bucket_id = 'photos' and auth.role() = 'authenticated')
  with check (bucket_id = 'photos' and auth.role() = 'authenticated');

drop policy if exists "authenticated full access signatures" on storage.objects;
create policy "authenticated full access signatures" on storage.objects for all
  using (bucket_id = 'signatures' and auth.role() = 'authenticated')
  with check (bucket_id = 'signatures' and auth.role() = 'authenticated');
