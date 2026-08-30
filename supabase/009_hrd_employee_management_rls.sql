-- =========================================================================
-- HRIS Fajar Benua — Fix profiles update policy for HRD (Batch C4)
-- Run after 008_working_hours_and_leave_rules.sql. Additive: alters the
-- condition of an existing policy, does not touch table structure.
--
-- `profiles_update_own_or_admin` (002_rls_policies.sql) hardcoded
-- `current_role() = 'admin'`, unlike every other staff-facing table in
-- this schema (employees, attendance, leave_requests, leave_balances, ...),
-- which all use the shared `is_hr_or_admin()` helper. This meant an HRD
-- user could update an employee's row in `employees` but not their
-- `full_name` in `profiles` — silently blocking exactly the "HRD dapat
-- mengubah data karyawan" capability the original Phase 1 spec (section 2)
-- called for. This brings the policy in line with the same trust boundary
-- already used everywhere else, rather than introducing a new one.
--
-- `guard_profile_privileged_fields` (also 002_rls_policies.sql) is
-- untouched and keeps working exactly as before: it still blocks anyone
-- who isn't admin — including HRD — from changing `role` or `is_active`,
-- regardless of this policy change.
-- =========================================================================

alter policy "profiles_update_own_or_admin"
  on profiles
  using (id = auth.uid() or public.is_hr_or_admin())
  with check (id = auth.uid() or public.is_hr_or_admin());
