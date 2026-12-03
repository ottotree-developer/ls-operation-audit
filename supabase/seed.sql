-- Seed the 14 known outlet codes. Names are left null — fill in via the
-- app's Outlets screen (or edit directly here before running).
insert into outlets (code, name) values
  ('TSU', null),
  ('TMA', null),
  ('SBA', null),
  ('CCS', null),
  ('STP', null),
  ('SPK', null),
  ('BSP', null),
  ('MYT', null),
  ('PGA', null),
  ('TPG', null),
  ('DJM', null),
  ('PSC', null),
  ('AQP', null),
  ('KPG', null)
on conflict (code) do nothing;
