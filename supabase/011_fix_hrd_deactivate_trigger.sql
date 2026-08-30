-- =========================================================================
-- HRIS Fajar Benua — Fix privileged-field guard for HRD deactivate/resign
-- (Batch C7 — found during forced-password-change flow verification)
-- Run after 010_resignation.sql. Additive: replaces a trigger function
-- body, does not touch table structure or the trigger's attachment.
--
-- 002_rls_policies.sql's guard_profile_privileged_fields() blocked ANY
-- change to `is_active` unless the actor was Admin — which was correct
-- when only Admin could deactivate an employee, but 009 (Batch C4) opened
-- deactivateEmployee()/resignEmployee() to HRD too, without updating this
-- trigger to match. The result: HRD calling either of those two actions
-- would fail with "Only an admin can change role or active status" from
-- Postgres, even though services/employees.ts itself already correctly
-- allows it. Splitting the guard fixes this without loosening the part
-- that must stay strict: `role` changes remain Admin-only, exactly as
-- before (HRD must never be able to grant itself or anyone else Admin —
-- unchanged); only `is_active` now also allows HRD, matching the same
-- is_hr_or_admin() trust boundary already used everywhere else.
-- =========================================================================

create or replace function public.guard_profile_privileged_fields()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if public.current_role() <> 'admin'
     and new.role is distinct from old.role then
    raise exception 'Only an admin can change role';
  end if;

  if not public.is_hr_or_admin()
     and new.is_active is distinct from old.is_active then
    raise exception 'Only an admin or HRD can change active status';
  end if;

  return new;
end;
$$;
