-- =========================================================================
-- HRIS Fajar Benua — Row Level Security
-- Run after 001_schema.sql. Every table below has RLS enabled; a table
-- with no policy for a given operation denies that operation by default,
-- which is what we want for e.g. deleting audit_logs.
-- =========================================================================

-- -------------------------------------------------------------------------
-- Helper functions (security definer: read profiles/employees without
-- recursing into their own RLS policies).
-- -------------------------------------------------------------------------
create or replace function public.current_role()
returns app_role
language sql
security definer
set search_path = public
stable
as $$
  select role from profiles where id = auth.uid();
$$;

create or replace function public.current_employee_id()
returns uuid
language sql
security definer
set search_path = public
stable
as $$
  select id from employees where profile_id = auth.uid();
$$;

create or replace function public.is_hr_or_admin()
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select public.current_role() in ('admin', 'hrd');
$$;

-- -------------------------------------------------------------------------
-- profiles
-- -------------------------------------------------------------------------
alter table profiles enable row level security;

create policy "profiles_select_own_or_staff"
  on profiles for select
  using (id = auth.uid() or public.is_hr_or_admin());

create policy "profiles_update_own_or_admin"
  on profiles for update
  using (id = auth.uid() or public.current_role() = 'admin')
  with check (id = auth.uid() or public.current_role() = 'admin');

-- Prevent a non-admin from elevating their own role or reactivating
-- themselves — role/is_active changes must go through an admin.
create or replace function public.guard_profile_privileged_fields()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if public.current_role() <> 'admin'
     and (new.role is distinct from old.role or new.is_active is distinct from old.is_active) then
    raise exception 'Only an admin can change role or active status';
  end if;
  return new;
end;
$$;

create trigger trg_guard_profile_privileged_fields
  before update on profiles
  for each row execute function public.guard_profile_privileged_fields();

-- Inserts into profiles happen via the Admin server action using the
-- service role client (auth.admin.createUser + insert), so no public
-- insert policy is defined — direct client inserts are denied by default.

-- -------------------------------------------------------------------------
-- departments / positions — readable by all authenticated staff,
-- manageable by admin/hrd.
-- -------------------------------------------------------------------------
alter table departments enable row level security;
alter table positions enable row level security;

create policy "departments_select_all" on departments for select
  using (auth.uid() is not null);
create policy "departments_manage_hr_admin" on departments for all
  using (public.is_hr_or_admin()) with check (public.is_hr_or_admin());

create policy "positions_select_all" on positions for select
  using (auth.uid() is not null);
create policy "positions_manage_hr_admin" on positions for all
  using (public.is_hr_or_admin()) with check (public.is_hr_or_admin());

-- -------------------------------------------------------------------------
-- employees
-- -------------------------------------------------------------------------
alter table employees enable row level security;

create policy "employees_select_own_or_staff"
  on employees for select
  using (profile_id = auth.uid() or public.is_hr_or_admin());

create policy "employees_insert_hr_admin"
  on employees for insert
  with check (public.is_hr_or_admin());

create policy "employees_update_own_or_staff"
  on employees for update
  using (profile_id = auth.uid() or public.is_hr_or_admin())
  with check (profile_id = auth.uid() or public.is_hr_or_admin());

-- Employees may only edit contact-type fields on their own row; HR-owned
-- fields (status, dept, position, supervisor, hire/resign dates, code)
-- require admin/hrd. Enforced here since RLS has no column granularity.
create or replace function public.guard_employee_hr_fields()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_hr_or_admin() then
    if new.employee_code is distinct from old.employee_code
       or new.department_id is distinct from old.department_id
       or new.position_id is distinct from old.position_id
       or new.supervisor_id is distinct from old.supervisor_id
       or new.employment_status is distinct from old.employment_status
       or new.hire_date is distinct from old.hire_date
       or new.resign_date is distinct from old.resign_date then
      raise exception 'Only HR/Admin can change employment details';
    end if;
  end if;
  return new;
end;
$$;

create trigger trg_guard_employee_hr_fields
  before update on employees
  for each row execute function public.guard_employee_hr_fields();

-- No delete policy anywhere — employees are deactivated via
-- employment_status/is_active, never hard-deleted.

-- -------------------------------------------------------------------------
-- office_locations — read by any authenticated user (needed for the
-- "X meters away" UI), managed by admin only.
-- -------------------------------------------------------------------------
alter table office_locations enable row level security;

create policy "office_locations_select_all" on office_locations for select
  using (auth.uid() is not null);
create policy "office_locations_manage_admin" on office_locations for all
  using (public.current_role() = 'admin')
  with check (public.current_role() = 'admin');

-- -------------------------------------------------------------------------
-- attendance
-- -------------------------------------------------------------------------
alter table attendance enable row level security;

create policy "attendance_select_own_or_staff"
  on attendance for select
  using (employee_id = public.current_employee_id() or public.is_hr_or_admin());

create policy "attendance_insert_own_or_staff"
  on attendance for insert
  with check (employee_id = public.current_employee_id() or public.is_hr_or_admin());

create policy "attendance_update_own_or_staff"
  on attendance for update
  using (employee_id = public.current_employee_id() or public.is_hr_or_admin())
  with check (employee_id = public.current_employee_id() or public.is_hr_or_admin());

-- -------------------------------------------------------------------------
-- leave_types — reference data, readable by all, managed by hr/admin.
-- -------------------------------------------------------------------------
alter table leave_types enable row level security;

create policy "leave_types_select_all" on leave_types for select
  using (auth.uid() is not null);
create policy "leave_types_manage_hr_admin" on leave_types for all
  using (public.is_hr_or_admin()) with check (public.is_hr_or_admin());

-- -------------------------------------------------------------------------
-- leave_balances
-- -------------------------------------------------------------------------
alter table leave_balances enable row level security;

create policy "leave_balances_select_own_or_staff"
  on leave_balances for select
  using (employee_id = public.current_employee_id() or public.is_hr_or_admin());

create policy "leave_balances_manage_hr_admin"
  on leave_balances for insert
  with check (public.is_hr_or_admin());

create policy "leave_balances_update_hr_admin"
  on leave_balances for update
  using (public.is_hr_or_admin())
  with check (public.is_hr_or_admin());

-- -------------------------------------------------------------------------
-- leave_requests
-- -------------------------------------------------------------------------
alter table leave_requests enable row level security;

create policy "leave_requests_select_own_or_staff"
  on leave_requests for select
  using (employee_id = public.current_employee_id() or public.is_hr_or_admin());

create policy "leave_requests_insert_own"
  on leave_requests for insert
  with check (employee_id = public.current_employee_id());

-- Employees may only cancel their own still-pending request; HR/admin can
-- update any request (approve/reject/annotate).
create policy "leave_requests_update_own_or_staff"
  on leave_requests for update
  using (
    (employee_id = public.current_employee_id() and status = 'pending')
    or public.is_hr_or_admin()
  )
  with check (
    (employee_id = public.current_employee_id() and status in ('pending', 'cancelled'))
    or public.is_hr_or_admin()
  );

-- -------------------------------------------------------------------------
-- payrolls / payroll_items
-- Employees only ever see their own PUBLISHED payroll — draft/finalized
-- payroll is HR-internal until published.
-- -------------------------------------------------------------------------
alter table payrolls enable row level security;
alter table payroll_items enable row level security;

create policy "payrolls_select_own_published_or_staff"
  on payrolls for select
  using (
    (employee_id = public.current_employee_id() and status = 'published')
    or public.is_hr_or_admin()
  );

create policy "payrolls_manage_hr_admin"
  on payrolls for insert
  with check (public.is_hr_or_admin());

create policy "payrolls_update_hr_admin"
  on payrolls for update
  using (public.is_hr_or_admin())
  with check (public.is_hr_or_admin());

-- Once finalized, only an admin may still edit (e.g. correcting an error);
-- hrd can edit freely only while status = 'draft'.
create or replace function public.guard_payroll_finalized()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if old.status <> 'draft' and public.current_role() <> 'admin' then
    if new.basic_salary is distinct from old.basic_salary
       or new.allowances is distinct from old.allowances
       or new.overtime is distinct from old.overtime
       or new.bonus is distinct from old.bonus
       or new.deductions is distinct from old.deductions
       or new.bpjs is distinct from old.bpjs
       or new.tax is distinct from old.tax then
      raise exception 'Finalized/published payroll amounts can only be corrected by an admin';
    end if;
  end if;
  return new;
end;
$$;

create trigger trg_guard_payroll_finalized
  before update on payrolls
  for each row execute function public.guard_payroll_finalized();

create policy "payroll_items_select_via_parent"
  on payroll_items for select
  using (
    exists (
      select 1 from payrolls p
      where p.id = payroll_items.payroll_id
        and (
          (p.employee_id = public.current_employee_id() and p.status = 'published')
          or public.is_hr_or_admin()
        )
    )
  );

create policy "payroll_items_manage_hr_admin"
  on payroll_items for all
  using (public.is_hr_or_admin())
  with check (public.is_hr_or_admin());

-- -------------------------------------------------------------------------
-- notifications — each user reads/marks-read only their own. Inserts are
-- performed server-side via the service-role admin client (e.g. when a
-- leave request is approved), so no insert policy is granted here.
-- -------------------------------------------------------------------------
alter table notifications enable row level security;

create policy "notifications_select_own"
  on notifications for select
  using (profile_id = auth.uid());

create policy "notifications_update_own"
  on notifications for update
  using (profile_id = auth.uid())
  with check (profile_id = auth.uid());

-- -------------------------------------------------------------------------
-- audit_logs — append-only, no update/delete policy for anyone. Inserts
-- happen via the service-role admin client from server actions/routes.
-- -------------------------------------------------------------------------
alter table audit_logs enable row level security;

create policy "audit_logs_select_staff"
  on audit_logs for select
  using (public.is_hr_or_admin());

-- -------------------------------------------------------------------------
-- system_settings — admin only.
-- -------------------------------------------------------------------------
alter table system_settings enable row level security;

create policy "system_settings_select_admin"
  on system_settings for select
  using (public.current_role() = 'admin');
create policy "system_settings_manage_admin"
  on system_settings for all
  using (public.current_role() = 'admin')
  with check (public.current_role() = 'admin');
