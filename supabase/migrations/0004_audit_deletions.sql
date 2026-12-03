-- Deleting a submitted audit is permanent and destroys the underlying
-- record, so keep an independent log of *why* — snapshotting the fields
-- that would otherwise vanish with the row. No FK to `audits` (the whole
-- point is this outlives that row); outlet_id/deleted_by keep FKs since
-- those rows persist.
create table if not exists audit_deletions (
  id uuid primary key,
  audit_id uuid not null,
  outlet_id uuid references outlets(id),
  inspection_date date,
  overall_result text,
  pass_rate numeric(5, 2),
  deleted_by uuid references profiles(id),
  reason text not null,
  deleted_at timestamptz not null default now()
);

create index if not exists audit_deletions_outlet_idx on audit_deletions(outlet_id);

alter table audit_deletions enable row level security;

drop policy if exists "authenticated full access" on audit_deletions;
create policy "authenticated full access" on audit_deletions for all
  using (auth.role() = 'authenticated') with check (auth.role() = 'authenticated');
