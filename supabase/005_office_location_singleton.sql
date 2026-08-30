-- =========================================================================
-- HRIS Fajar Benua — Enforce a single active office location
-- Run after 004_storage.sql. Bugfix migration: application code alone
-- (upsertOfficeLocation) could previously leave more than one
-- office_locations row flagged is_active = true if an update was ever
-- misrouted into an insert, and getActiveOfficeLocation() had no reliable
-- way to know which one was "the real one". This adds a database-level
-- guarantee so that state is structurally impossible going forward.
-- =========================================================================

-- If duplicates already exist (from before this fix), keep only the most
-- recently updated active row and deactivate the rest.
with ranked as (
  select id, row_number() over (order by updated_at desc, created_at desc) as rn
  from office_locations
  where is_active = true
)
update office_locations
set is_active = false
where id in (select id from ranked where rn > 1);

-- At most one row can have is_active = true at any time.
create unique index if not exists office_locations_single_active
  on office_locations (is_active)
  where is_active = true;
