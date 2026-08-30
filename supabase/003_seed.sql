-- =========================================================================
-- HRIS Fajar Benua — Auth trigger + seed/reference data
-- Run after 002_rls_policies.sql.
-- =========================================================================

-- -------------------------------------------------------------------------
-- Auto-create a profiles row whenever a new auth.users row appears.
-- Defaults to role='karyawan'; the Admin "Create Employee Account" flow
-- (using the service-role client) updates the role right after, when the
-- account being created is HRD/Admin.
-- -------------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, full_name, email, role, is_active)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', new.email),
    new.email,
    coalesce((new.raw_user_meta_data ->> 'role')::app_role, 'karyawan'),
    true
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- -------------------------------------------------------------------------
-- Reference data
-- -------------------------------------------------------------------------
insert into leave_types (name, default_days_per_year, requires_attachment) values
  ('Annual Leave', 12, false),
  ('Sick Leave', 12, true),
  ('Special Leave', 3, true)
on conflict (name) do nothing;

-- Example office location — Admin should update this via the Settings
-- page with Fajar Benua's real coordinates before go-live.
insert into office_locations (name, latitude, longitude, radius_meters, is_active)
values ('Kantor Pusat Fajar Benua', -6.200000, 106.816666, 100, true)
on conflict do nothing;

insert into system_settings (key, value) values
  ('company_name', '"Fajar Benua"'),
  ('work_start_time', '"08:00"'),
  ('late_tolerance_minutes', '15')
on conflict (key) do nothing;
