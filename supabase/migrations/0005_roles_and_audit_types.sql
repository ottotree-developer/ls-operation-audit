-- Roles (admin / auditor) and audit types (monthly / ad-hoc).
-- Run once in the Supabase SQL editor.

alter table profiles add column if not exists role text not null default 'auditor'
  check (role in ('admin', 'auditor'));

alter table audits add column if not exists audit_type text not null default 'monthly'
  check (audit_type in ('monthly', 'adhoc'));

-- If nobody is an admin yet, the longest-standing profile becomes the first admin.
-- Promote/demote anyone else from the Auditors page afterwards.
update profiles set role = 'admin'
where id = (select id from profiles order by created_at asc limit 1)
  and not exists (select 1 from profiles where role = 'admin');

-- Helpers (security definer so policies can look at profiles/audits without recursion).
create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where id = auth.uid() and role = 'admin');
$$;

create or replace function public.my_role() returns text
language sql stable security definer set search_path = public as $$
  select coalesce((select role from profiles where id = auth.uid()), 'auditor');
$$;

create or replace function public.owns_audit(aid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from audits where id = aid and inspector_id = auth.uid());
$$;

-- outlets: everyone signed in can read; only admins change them.
drop policy if exists "authenticated full access" on outlets;
create policy "outlets read" on outlets for select using (auth.role() = 'authenticated');
create policy "outlets admin insert" on outlets for insert with check (public.is_admin());
create policy "outlets admin update" on outlets for update using (public.is_admin()) with check (public.is_admin());
create policy "outlets admin delete" on outlets for delete using (public.is_admin());

-- audits: everyone signed in can read; owner or admin can write.
drop policy if exists "authenticated full access" on audits;
create policy "audits read" on audits for select using (auth.role() = 'authenticated');
create policy "audits insert own or admin" on audits for insert
  with check (inspector_id = auth.uid() or public.is_admin());
create policy "audits update own or admin" on audits for update
  using (inspector_id = auth.uid() or public.is_admin())
  with check (inspector_id = auth.uid() or public.is_admin());
create policy "audits delete own or admin" on audits for delete
  using (inspector_id = auth.uid() or public.is_admin());

-- audit_items / audit_findings follow the parent audit.
drop policy if exists "authenticated full access" on audit_items;
create policy "items read" on audit_items for select using (auth.role() = 'authenticated');
create policy "items write own or admin" on audit_items for all
  using (public.owns_audit(audit_id) or public.is_admin())
  with check (public.owns_audit(audit_id) or public.is_admin());

drop policy if exists "authenticated full access" on audit_findings;
create policy "findings read" on audit_findings for select using (auth.role() = 'authenticated');
create policy "findings write own or admin" on audit_findings for all
  using (public.owns_audit(audit_id) or public.is_admin())
  with check (public.owns_audit(audit_id) or public.is_admin());

-- deletion log
drop policy if exists "authenticated full access" on audit_deletions;
create policy "deletions read" on audit_deletions for select using (auth.role() = 'authenticated');
create policy "deletions insert" on audit_deletions for insert
  with check (public.is_admin() or deleted_by = auth.uid());
create policy "deletions update admin" on audit_deletions for update
  using (public.is_admin()) with check (public.is_admin());

-- profiles: read all; edit own (but never your own role) or any if admin.
drop policy if exists "update own profile" on profiles;
drop policy if exists "insert own profile" on profiles;
create policy "profiles update own or admin" on profiles for update
  using (auth.uid() = id or public.is_admin())
  with check (public.is_admin() or (auth.uid() = id and role = public.my_role()));
create policy "profiles insert" on profiles for insert
  with check (public.is_admin() or (auth.uid() = id and role = 'auditor'));

-- photos bucket: anyone signed in can view; only the audit's owner or an admin can add/replace/remove.
drop policy if exists "authenticated full access photos" on storage.objects;
create policy "photos read" on storage.objects for select
  using (bucket_id = 'photos' and auth.role() = 'authenticated');
create policy "photos write own or admin" on storage.objects for all
  using (bucket_id = 'photos' and (
    public.is_admin() or case when (storage.foldername(name))[1] ~ '^[0-9a-f-]{36}$'
      then public.owns_audit(((storage.foldername(name))[1])::uuid) else false end))
  with check (bucket_id = 'photos' and (
    public.is_admin() or case when (storage.foldername(name))[1] ~ '^[0-9a-f-]{36}$'
      then public.owns_audit(((storage.foldername(name))[1])::uuid) else false end));
