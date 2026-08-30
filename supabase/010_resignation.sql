-- =========================================================================
-- HRIS Fajar Benua — Resignation fields (Batch C5)
-- Run after 009_hrd_employee_management_rls.sql. Additive.
--
-- Reuses what already exists in 001_schema.sql rather than duplicating it:
-- `employment_status` already accepts 'resigned', `resign_date` already
-- exists with a resign_date >= hire_date constraint, and `updated_at`
-- already auto-updates via the existing trg_set_updated_at trigger. Only
-- the reason and the actor/timestamp of the resignation *action* itself
-- (distinct from resign_date, which is the business-effective date HR
-- enters, possibly different from when they recorded it) are new.
-- =========================================================================

alter table employees
  add column if not exists resignation_reason text,
  add column if not exists resigned_by uuid references profiles (id) on delete set null,
  add column if not exists resigned_at timestamptz;
