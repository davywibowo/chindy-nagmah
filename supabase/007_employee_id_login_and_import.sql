-- =========================================================================
-- HRIS Fajar Benua — Employee ID login + batch Excel import (Batch B)
-- Run after 006_leave_attachment_limits.sql. Additive migration.
-- =========================================================================

-- -------------------------------------------------------------------------
-- profiles.must_change_password
-- Set true for accounts created via bulk import; the employee is forced to
-- /change-password before reaching anything else (enforced in middleware),
-- and it flips back to false once they set their own password.
-- -------------------------------------------------------------------------
alter table profiles
  add column if not exists must_change_password boolean not null default false;

-- -------------------------------------------------------------------------
-- import_jobs / import_job_items
-- One row per Excel import attempt, and one row per spreadsheet row within
-- it. Processing happens in small batches driven by the browser (see
-- services/import.ts) rather than one long request — job state lives here
-- so a batch run can be resumed after a closed tab/dropped connection
-- without re-creating already-succeeded accounts (resuming only ever
-- re-queries rows still `status = 'pending'`).
-- -------------------------------------------------------------------------
create table import_jobs (
  id uuid primary key default gen_random_uuid(),
  created_by uuid references profiles (id) on delete set null,
  file_name text not null,
  status text not null default 'pending', -- pending | processing | completed | completed_with_errors
  total_rows integer not null default 0,
  processed_rows integer not null default 0,
  success_count integer not null default 0,
  failed_count integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table import_job_items (
  id uuid primary key default gen_random_uuid(),
  import_job_id uuid not null references import_jobs (id) on delete cascade,
  row_number integer not null,
  employee_code text not null,
  full_name text not null,
  email text not null,
  department_name text,
  position_name text,
  -- Resolved once during validation (createImportJob), reused as-is during
  -- batch processing — avoids re-resolving department/position names again
  -- later, which could otherwise behave differently if something changed
  -- in between validation and processing.
  department_id uuid references departments (id) on delete set null,
  position_id uuid references positions (id) on delete set null,
  status text not null default 'pending', -- pending | success | failed
  error_message text,
  -- Cleared (set to null) by exportImportCredentials() immediately after
  -- the credential Excel is generated — never left sitting in the database
  -- once it's no longer needed for that one export.
  temporary_password text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index idx_import_job_items_job on import_job_items (import_job_id);
create index idx_import_job_items_job_status on import_job_items (import_job_id, status);

do $$
declare
  t text;
begin
  for t in select unnest(array['import_jobs', 'import_job_items'])
  loop
    execute format(
      'create trigger trg_set_updated_at before update on %I
       for each row execute function set_updated_at();', t
    );
  end loop;
end $$;

-- -------------------------------------------------------------------------
-- RLS — Admin/HRD only, in line with Employee Management. No policy is
-- granted to karyawan, so the default is a hard deny for that role.
-- -------------------------------------------------------------------------
alter table import_jobs enable row level security;
alter table import_job_items enable row level security;

create policy "import_jobs_manage_hr_admin"
  on import_jobs for all
  using (public.is_hr_or_admin())
  with check (public.is_hr_or_admin());

create policy "import_job_items_manage_hr_admin"
  on import_job_items for all
  using (public.is_hr_or_admin())
  with check (public.is_hr_or_admin());
