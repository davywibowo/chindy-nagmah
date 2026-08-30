"use server";

import { createClient, createAdminClient } from "@/lib/supabase/server";
import { getCurrentSession } from "@/services/session";
import {
  createEmployeeAccountSchema,
  updateEmployeeSchema,
  resignEmployeeSchema,
  type CreateEmployeeAccountInput,
  type UpdateEmployeeInput,
  type ResignEmployeeInput,
} from "@/lib/validation";
import { writeAuditLog } from "@/services/audit";
import { getJakartaYear } from "@/lib/utils";
import { revalidatePath } from "next/cache";
import type { EmploymentStatus } from "@/types/database";

interface ActionResult {
  success: boolean;
  error?: string;
}

/**
 * Employee management (create/update/deactivate) is Admin+HRD, matching
 * every other staff-facing table in this app (attendance, leave, ...) —
 * the per-URL layouts (`app/admin/layout.tsx` vs `app/hr/layout.tsx`)
 * still separately gate *which section* each role lands in; this is the
 * shared service-layer check both call into, same pattern as
 * services/leave.ts's reviewLeaveRequest().
 */
async function requireEmployeeManagementSession() {
  const session = await getCurrentSession();
  if (session.role !== "admin" && session.role !== "hrd") {
    return null;
  }
  return session;
}

/**
 * Seeds this year's leave balance for an employee, using each active leave
 * type's default annual allotment. Shared by both the single "Tambah
 * Karyawan" flow below and the bulk Excel import (services/import.ts) so
 * the two account-creation paths can't silently drift apart. Best-effort:
 * a failure here is logged but doesn't fail the caller — HR can still
 * backfill balances manually from the Leave module if this ever fails.
 */
export async function seedLeaveBalancesForEmployee(employeeId: string): Promise<void> {
  const supabase = createClient();

  const { data: leaveTypes } = await supabase
    .from("leave_types")
    .select("id, default_days_per_year")
    .eq("is_active", true);

  if (!leaveTypes || leaveTypes.length === 0) return;

  const currentYear = getJakartaYear();
  const { error } = await supabase.from("leave_balances").insert(
    leaveTypes.map((lt) => ({
      employee_id: employeeId,
      leave_type_id: lt.id,
      year: currentYear,
      total_days: lt.default_days_per_year,
      used_days: 0,
    }))
  );

  if (error) {
    console.error("Failed to seed leave balances for employee:", employeeId, error.message);
  }
}

/**
 * Admin-only: creates a Supabase Auth user, then the employee row.
 * The `handle_new_user` DB trigger creates the profiles row automatically
 * (role comes from the auth user's metadata, set below).
 */
export async function createEmployeeAccount(
  input: CreateEmployeeAccountInput
): Promise<ActionResult> {
  const session = await requireEmployeeManagementSession();
  if (!session) return { success: false, error: "Anda tidak memiliki izin untuk membuat akun karyawan." };

  const parsed = createEmployeeAccountSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message ?? "Data tidak valid" };
  }
  const data = parsed.data;

  // Original Phase 1 rule: HRD can manage employees but must never be able
  // to grant Admin access — enforced here server-side, not just by hiding
  // the option in the form (CreateEmployeeForm's `canCreateAdmin` prop does
  // that too, but this is the check that actually can't be bypassed).
  if (session.role === "hrd" && data.role === "admin") {
    return { success: false, error: "HRD tidak dapat membuat akun dengan role Admin." };
  }

  const admin = createAdminClient();

  const tempPassword = crypto.randomUUID();

  const { data: created, error: createUserError } = await admin.auth.admin.createUser({
    email: data.email,
    password: tempPassword,
    email_confirm: true,
    user_metadata: { full_name: data.full_name, role: data.role },
  });

  if (createUserError || !created.user) {
    return { success: false, error: createUserError?.message ?? "Gagal membuat akun" };
  }

  // Give the trigger a moment to insert the profile row, then insert employee.
  const supabase = createClient();
  const { error: employeeError } = await supabase.from("employees").insert({
    profile_id: created.user.id,
    employee_code: data.employee_code,
    phone: data.phone ?? null,
    department_id: data.department_id ?? null,
    position_id: data.position_id ?? null,
    supervisor_id: data.supervisor_id ?? null,
    hire_date: data.hire_date,
    employment_status: "active",
  });

  if (employeeError) {
    // Roll back the auth user so we don't leave an orphaned account.
    await admin.auth.admin.deleteUser(created.user.id);
    return { success: false, error: employeeError.message };
  }

  const { data: employeeRow } = await supabase
    .from("employees")
    .select("id")
    .eq("profile_id", created.user.id)
    .single();

  if (employeeRow) {
    await seedLeaveBalancesForEmployee(employeeRow.id);
  }

  // Trigger the password-reset email so the employee sets their own password.
  await admin.auth.resetPasswordForEmail(data.email);

  await writeAuditLog({
    userId: session.userId,
    action: "admin.create_employee_account",
    targetType: "employee",
    targetId: created.user.id,
    metadata: { email: data.email, role: data.role, employee_code: data.employee_code },
  });

  revalidatePath("/admin/employees");
  return { success: true };
}

/** Admin/HRD: soft-deactivate an employee (never a hard delete). */
export async function deactivateEmployee(employeeId: string, profileId: string): Promise<ActionResult> {
  const session = await requireEmployeeManagementSession();
  if (!session) return { success: false, error: "Anda tidak memiliki izin untuk menonaktifkan karyawan." };

  const supabase = createClient();

  // Same principle as the create-account guard above: HRD manages
  // employees but shouldn't be able to deactivate an Admin account.
  if (session.role === "hrd") {
    const { data: targetProfile } = await supabase.from("profiles").select("role").eq("id", profileId).maybeSingle();
    if (targetProfile?.role === "admin") {
      return { success: false, error: "HRD tidak dapat menonaktifkan akun Admin." };
    }
  }

  const { error } = await supabase
    .from("employees")
    .update({ employment_status: "inactive" })
    .eq("id", employeeId);

  if (error) return { success: false, error: error.message };

  await supabase.from("profiles").update({ is_active: false }).eq("id", profileId);

  await writeAuditLog({
    userId: session.userId,
    action: "admin.deactivate_employee",
    targetType: "employee",
    targetId: employeeId,
    metadata: {},
  });

  revalidatePath("/admin/employees");
  revalidatePath("/hr/employees");
  return { success: true };
}

/** Admin/HRD: update an employee's editable fields. See updateEmployeeSchema for what's deliberately excluded (Employee ID, email). */
export async function updateEmployee(
  employeeId: string,
  profileId: string,
  input: UpdateEmployeeInput
): Promise<ActionResult> {
  const session = await requireEmployeeManagementSession();
  if (!session) return { success: false, error: "Anda tidak memiliki izin untuk mengubah data karyawan." };

  const parsed = updateEmployeeSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message ?? "Data tidak valid" };
  }
  const data = parsed.data;

  const supabase = createClient();

  const { error: profileError } = await supabase
    .from("profiles")
    .update({ full_name: data.full_name })
    .eq("id", profileId);
  if (profileError) return { success: false, error: profileError.message };

  const { error: employeeError } = await supabase
    .from("employees")
    .update({
      phone: data.phone || null,
      department_id: data.department_id ?? null,
      position_id: data.position_id ?? null,
      supervisor_id: data.supervisor_id ?? null,
      hire_date: data.hire_date,
    })
    .eq("id", employeeId);
  if (employeeError) return { success: false, error: employeeError.message };

  await writeAuditLog({
    userId: session.userId,
    action: "hrd.update_employee",
    targetType: "employee",
    targetId: employeeId,
    metadata: { ...data },
  });

  revalidatePath("/admin/employees");
  revalidatePath("/hr/employees");
  return { success: true };
}

export interface EmployeeListRow {
  id: string;
  profileId: string;
  employeeCode: string;
  fullName: string;
  email: string;
  role: string;
  phone: string | null;
  departmentId: string | null;
  departmentName: string | null;
  positionId: string | null;
  positionName: string | null;
  supervisorId: string | null;
  hireDate: string;
  employmentStatus: EmploymentStatus;
}

export interface EmployeeListFilters {
  search?: string;
  status?: EmploymentStatus | "";
  page?: number;
  pageSize?: number;
}

/**
 * Paginated, searchable employee list — shared by both /admin/employees
 * and /hr/employees, same filter/pagination shape already used by
 * getAttendanceMonitor() and getLeaveRequestsForReview() rather than a
 * one-off full-table fetch.
 */
export async function getEmployeeList(filters: EmployeeListFilters): Promise<{ rows: EmployeeListRow[]; total: number }> {
  const supabase = createClient();
  const page = filters.page ?? 1;
  const pageSize = filters.pageSize ?? 20;
  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;

  let query = supabase
    .from("employees")
    .select(
      "id, profile_id, employee_code, phone, department_id, position_id, supervisor_id, hire_date, employment_status",
      { count: "exact" }
    )
    .order("created_at", { ascending: false });

  if (filters.status) query = query.eq("employment_status", filters.status);

  const { data: employees, count } = await query;

  const profileIds = [...new Set((employees ?? []).map((e) => e.profile_id))];
  const departmentIds = [...new Set((employees ?? []).map((e) => e.department_id).filter(Boolean))] as string[];
  const positionIds = [...new Set((employees ?? []).map((e) => e.position_id).filter(Boolean))] as string[];

  const [{ data: profiles }, { data: departments }, { data: positions }] = await Promise.all([
    profileIds.length
      ? supabase.from("profiles").select("id, full_name, email, role").in("id", profileIds)
      : Promise.resolve({ data: [] as { id: string; full_name: string; email: string; role: string }[] }),
    departmentIds.length
      ? supabase.from("departments").select("id, name").in("id", departmentIds)
      : Promise.resolve({ data: [] as { id: string; name: string }[] }),
    positionIds.length
      ? supabase.from("positions").select("id, title").in("id", positionIds)
      : Promise.resolve({ data: [] as { id: string; title: string }[] }),
  ]);

  const profileById = new Map((profiles ?? []).map((p) => [p.id, p]));
  const deptById = new Map((departments ?? []).map((d) => [d.id, d.name]));
  const posById = new Map((positions ?? []).map((p) => [p.id, p.title]));

  let rows: EmployeeListRow[] = (employees ?? []).map((e) => {
    const profile = profileById.get(e.profile_id);
    return {
      id: e.id,
      profileId: e.profile_id,
      employeeCode: e.employee_code,
      fullName: profile?.full_name ?? "—",
      email: profile?.email ?? "—",
      role: profile?.role ?? "—",
      phone: e.phone,
      departmentId: e.department_id,
      departmentName: e.department_id ? deptById.get(e.department_id) ?? null : null,
      positionId: e.position_id,
      positionName: e.position_id ? posById.get(e.position_id) ?? null : null,
      supervisorId: e.supervisor_id,
      hireDate: e.hire_date,
      employmentStatus: e.employment_status,
    };
  });

  // Search applied in-memory post-join (same approach already used in
  // getAttendanceMonitor/getLeaveRequestsForReview) since it spans the
  // joined profile name/email as well as the employee code.
  if (filters.search) {
    const needle = filters.search.toLowerCase();
    rows = rows.filter(
      (r) => r.fullName.toLowerCase().includes(needle) || r.employeeCode.toLowerCase().includes(needle) || r.email.toLowerCase().includes(needle)
    );
  }

  const total = filters.search ? rows.length : count ?? 0;
  const paginated = filters.search ? rows.slice(from, to + 1) : rows;

  return { rows: paginated, total };
}

/**
 * Admin/HRD: mark an employee as resigned. Never deletes anything — the
 * employee row, and every attendance/leave/payroll/audit record tied to
 * it, stays exactly where it is; only `employment_status` changes (plus
 * the resignation-specific fields added in 010_resignation.sql). Also
 * deactivates the profile (`is_active = false`), which — via the existing
 * middleware/session checks — already blocks the employee from logging in
 * at all, and therefore from checking in/out or doing anything else.
 */
export async function resignEmployee(
  employeeId: string,
  profileId: string,
  input: ResignEmployeeInput
): Promise<ActionResult> {
  const session = await requireEmployeeManagementSession();
  if (!session) return { success: false, error: "Anda tidak memiliki izin untuk memproses resign karyawan." };

  const parsed = resignEmployeeSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message ?? "Data tidak valid" };
  }

  const supabase = createClient();

  // Same principle as create/deactivate: HRD manages employees but
  // shouldn't be able to end an Admin's employment.
  if (session.role === "hrd") {
    const { data: targetProfile } = await supabase.from("profiles").select("role").eq("id", profileId).maybeSingle();
    if (targetProfile?.role === "admin") {
      return { success: false, error: "HRD tidak dapat memproses resign untuk akun Admin." };
    }
  }

  const { error: employeeError } = await supabase
    .from("employees")
    .update({
      employment_status: "resigned",
      resign_date: parsed.data.resign_date,
      resignation_reason: parsed.data.reason,
      resigned_by: session.userId,
      resigned_at: new Date().toISOString(),
    })
    .eq("id", employeeId);

  if (employeeError) return { success: false, error: employeeError.message };

  await supabase.from("profiles").update({ is_active: false }).eq("id", profileId);

  await writeAuditLog({
    userId: session.userId,
    action: "hrd.resign_employee",
    targetType: "employee",
    targetId: employeeId,
    metadata: { resign_date: parsed.data.resign_date, reason: parsed.data.reason },
  });

  revalidatePath("/admin/employees");
  revalidatePath("/hr/employees");
  return { success: true };
}
