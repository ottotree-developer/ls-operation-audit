-- Tracks when a Photo Evidence Log finding was actually fixed, so
-- rectification can be updated after an audit is submitted and the rate can
-- be rolled up per outlet on the dashboard.
alter table audit_findings add column if not exists rectified_date date;
