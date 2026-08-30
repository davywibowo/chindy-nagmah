-- =========================================================================
-- HRIS Fajar Benua — Database Schema
-- Run in Supabase SQL editor, or via `supabase db push`, in this order:
--   001_schema.sql -> 002_rls_policies.sql -> 003_seed.sql
-- =========================================================================

-- -------------------------------------------------------------------------
-- Extensions
-- -------------------------------------------------------------------------
create extension if not exists "pgcrypto";

-- -------------------------------------------------------------------------
-- Enums
-- -------------------------------------------------------------------------
create type app_role as enum ('admin', 'hrd', 'karyawan');
create type employment_status as enum ('active', 'inactive', 'resigned');
create type attendance_status as enum ('present', 'late', 'absent', 'leave', 'permission');
create type leave_request_status as enum ('pending', 'approved', 'rejected', 'cancelled');
create type payroll_status as enum ('draft', 'finalized', 'published');

-- -------------------------------------------------------------------------
-- profiles
-- One row per auth.users record. Source of truth for role & active status.
-- -------------------------------------------------------------------------
create table profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null,
  email text not null unique,
  role app_role not null default 'karyawan',
  is_active boolean not null default true,
  avatar_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table profiles is 'Mirrors auth.users with app-level role and active status.';

-- -------------------------------------------------------------------------
-- departments / positions
-- -------------------------------------------------------------------------
create table departments (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  description text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table positions (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  department_id uuid references departments (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (title, department_id)
);

-- -------------------------------------------------------------------------
-- employees
-- Extends profiles with HR-specific data. Never hard-deleted.
-- -------------------------------------------------------------------------
create table employees (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null unique references profiles (id) on delete cascade,
  employee_code text not null unique,
  phone text,
  address text,
  department_id uuid references departments (id) on delete set null,
  position_id uuid references positions (id) on delete set null,
  supervisor_id uuid references employees (id) on delete set null,
  employment_status employment_status not null default 'active',
  hire_date date not null default current_date,
  resign_date date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint resign_date_after_hire check (resign_date is null or resign_date >= hire_date)
);

create index idx_employees_department on employees (department_id);
create index idx_employees_supervisor on employees (supervisor_id);
create index idx_employees_status on employees (employment_status);

-- -------------------------------------------------------------------------
-- office_locations
-- Configurable office coordinates & check-in radius (Admin managed).
-- -------------------------------------------------------------------------
create table office_locations (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  latitude double precision not null,
  longitude double precision not null,
  radius_meters integer not null default 100,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- -------------------------------------------------------------------------
-- attendance
-- -------------------------------------------------------------------------
create table attendance (
  id uuid primary key default gen_random_uuid(),
  employee_id uuid not null references employees (id) on delete cascade,
  attendance_date date not null default current_date,
  check_in timestamptz,
  check_out timestamptz,
  check_in_latitude double precision,
  check_in_longitude double precision,
  check_in_accuracy double precision,
  check_in_ip inet,
  check_in_device text,
  check_out_latitude double precision,
  check_out_longitude double precision,
  check_out_accuracy double precision,
  check_out_ip inet,
  check_out_device text,
  status attendance_status not null default 'present',
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (employee_id, attendance_date)
);

create index idx_attendance_employee_date on attendance (employee_id, attendance_date);
create index idx_attendance_date on attendance (attendance_date);

-- -------------------------------------------------------------------------
-- leave_types / leave_balances / leave_requests
-- -------------------------------------------------------------------------
create table leave_types (
  id uuid primary key default gen_random_uuid(),
  name text not null unique, -- e.g. Annual Leave, Sick Leave, Special Leave
  default_days_per_year integer not null default 0,
  requires_attachment boolean not null default false,
  is_active boolean not null default true
);

create table leave_balances (
  id uuid primary key default gen_random_uuid(),
  employee_id uuid not null references employees (id) on delete cascade,
  leave_type_id uuid not null references leave_types (id) on delete restrict,
  year integer not null,
  total_days numeric(5, 1) not null default 0,
  used_days numeric(5, 1) not null default 0,
  remaining_days numeric(5, 1) generated always as (total_days - used_days) stored,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (employee_id, leave_type_id, year)
);

create table leave_requests (
  id uuid primary key default gen_random_uuid(),
  employee_id uuid not null references employees (id) on delete cascade,
  leave_type_id uuid not null references leave_types (id) on delete restrict,
  start_date date not null,
  end_date date not null,
  total_days numeric(5, 1) not null,
  reason text not null,
  attachment_path text,
  status leave_request_status not null default 'pending',
  reviewed_by uuid references profiles (id) on delete set null,
  reviewed_at timestamptz,
  review_notes text,
  balance_applied boolean not null default false, -- guards against double-deduction
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint end_after_start check (end_date >= start_date)
);

create index idx_leave_requests_employee on leave_requests (employee_id);
create index idx_leave_requests_status on leave_requests (status);

-- -------------------------------------------------------------------------
-- payrolls / payroll_items
-- payrolls: one row per employee per period. payroll_items: line-item
-- breakdown (allowance types, deduction types) so the formula can evolve
-- without a schema migration.
-- -------------------------------------------------------------------------
create table payrolls (
  id uuid primary key default gen_random_uuid(),
  employee_id uuid not null references employees (id) on delete cascade,
  payroll_period text not null, -- e.g. '2026-08'
  basic_salary numeric(14, 2) not null default 0,
  allowances numeric(14, 2) not null default 0,
  overtime numeric(14, 2) not null default 0,
  bonus numeric(14, 2) not null default 0,
  deductions numeric(14, 2) not null default 0,
  bpjs numeric(14, 2) not null default 0,
  tax numeric(14, 2) not null default 0,
  gross_salary numeric(14, 2) generated always as
    (basic_salary + allowances + overtime + bonus) stored,
  net_salary numeric(14, 2) generated always as
    (basic_salary + allowances + overtime + bonus - deductions - bpjs - tax) stored,
  status payroll_status not null default 'draft',
  finalized_at timestamptz,
  finalized_by uuid references profiles (id) on delete set null,
  published_at timestamptz,
  published_by uuid references profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (employee_id, payroll_period)
);

create index idx_payrolls_period on payrolls (payroll_period);
create index idx_payrolls_employee on payrolls (employee_id);

create table payroll_items (
  id uuid primary key default gen_random_uuid(),
  payroll_id uuid not null references payrolls (id) on delete cascade,
  category text not null, -- 'allowance' | 'deduction' | 'bonus' | 'overtime'
  label text not null,
  amount numeric(14, 2) not null default 0,
  created_at timestamptz not null default now()
);

create index idx_payroll_items_payroll on payroll_items (payroll_id);

-- -------------------------------------------------------------------------
-- notifications
-- -------------------------------------------------------------------------
create table notifications (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references profiles (id) on delete cascade,
  title text not null,
  message text not null,
  type text not null default 'info', -- info | success | warning | danger
  link text,
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);

create index idx_notifications_profile on notifications (profile_id, is_read);

-- -------------------------------------------------------------------------
-- audit_logs
-- Append-only. No delete policy is granted to any role via the API.
-- -------------------------------------------------------------------------
create table audit_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references profiles (id) on delete set null,
  action text not null,
  target_type text not null,
  target_id uuid,
  metadata jsonb not null default '{}'::jsonb,
  ip_address inet,
  created_at timestamptz not null default now()
);

create index idx_audit_logs_user on audit_logs (user_id);
create index idx_audit_logs_target on audit_logs (target_type, target_id);
create index idx_audit_logs_created on audit_logs (created_at desc);

-- -------------------------------------------------------------------------
-- system_settings
-- Generic key/value store for config that doesn't warrant its own table.
-- -------------------------------------------------------------------------
create table system_settings (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now(),
  updated_by uuid references profiles (id) on delete set null
);

-- -------------------------------------------------------------------------
-- updated_at trigger helper, applied to every table that has the column
-- -------------------------------------------------------------------------
create or replace function set_updated_at()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

do $$
declare
  t text;
begin
  for t in
    select unnest(array[
      'profiles', 'departments', 'positions', 'employees', 'office_locations',
      'attendance', 'leave_balances', 'leave_requests', 'payrolls'
    ])
  loop
    execute format(
      'create trigger trg_set_updated_at before update on %I
       for each row execute function set_updated_at();', t
    );
  end loop;
end $$;
