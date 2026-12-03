-- Overall Result changes from a Pass/Fail binary to a letter grade banded by
-- pass rate: A+ 91-100, A 81-90, B 71-80, C 61-70, D 51-60, E below 51.
-- Run this against a project that already has 0001_init.sql applied.

-- Drop whatever the existing check constraint on audits.overall_result is
-- actually named (Postgres auto-names it, and that name isn't guaranteed).
do $$
declare
  found_constraint text;
begin
  select con.conname into found_constraint
  from pg_constraint con
  join pg_attribute att
    on att.attnum = any(con.conkey) and att.attrelid = con.conrelid
  where con.contype = 'c'
    and con.conrelid = 'audits'::regclass
    and att.attname = 'overall_result';

  if found_constraint is not null then
    execute format('alter table audits drop constraint %I', found_constraint);
  end if;
end $$;

-- Backfill existing rows (recomputed from their already-stored pass_rate)
-- before the new constraint goes on, since 'pass'/'fail' would violate it.
update audits set overall_result = case
  when pass_rate is null then null
  when pass_rate >= 91 then 'A+'
  when pass_rate >= 81 then 'A'
  when pass_rate >= 71 then 'B'
  when pass_rate >= 61 then 'C'
  when pass_rate >= 51 then 'D'
  else 'E'
end
where overall_result in ('pass', 'fail');

alter table audits add constraint audits_overall_result_check
  check (overall_result in ('A+', 'A', 'B', 'C', 'D', 'E'));
