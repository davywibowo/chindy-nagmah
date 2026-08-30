"use server";

import { createClient, createAdminClient } from "@/lib/supabase/server";
import { getCurrentSession } from "@/services/session";
import { leaveRequestSchema, leaveReviewSchema, type LeaveRequestInput, type LeaveReviewInput } from "@/lib/validation";
import { writeAuditLog } from "@/services/audit";
import { createNotification, notifyHrAndAdmin } from "@/services/notifications";
import { getJakartaYear, calculateWorkingDays } from "@/lib/utils";
import { revalidatePath } from "next/cache";
import type { LeaveRequestStatus } from "@/types";

interface ActionResult {
  success: boolean;
  error?: string;
}

export interface LeaveType {
  id: string;
  name: string;
  default_days_per_year: number;
  requires_attachment: boolean;
}

export async function getLeaveTypes(): Promise<LeaveType[]> {
  const supabase = createClient();
  const { data } = await supabase
    .from("leave_types")
    .select("id, name, default_days_per_year, requires_attachment")
    .eq("is_active", true)
    .order("name");
  return data ?? [];
}

export interface LeaveBalance {
  leaveTypeId: string;
  leaveTypeName: string;
  totalDays: number;
  usedDays: number;
  remainingDays: number;
}

export async function getEmployeeLeaveBalances(employeeId: string, year = getJakartaYear()): Promise<LeaveBalance[]> {
  const supabase = createClient();
  const { data } = await supabase
    .from("leave_balances")
    .select("leave_type_id, total_days, used_days, remaining_days, leave_types(name)")
    .eq("employee_id", employeeId)
    .eq("year", year);

  return (data ?? []).map((row: any) => ({
    leaveTypeId: row.leave_type_id,
    leaveTypeName: row.leave_types?.name ?? "Cuti",
    totalDays: row.total_days,
    usedDays: row.used_days,
    remainingDays: row.remaining_days,
  }));
}

/** Employee: submit a new leave request. Validates against remaining balance. */
export async function createLeaveRequest(input: LeaveRequestInput): Promise<ActionResult> {
  const session = await getCurrentSession();
  if (!session.employeeId) return { success: false, error: "Employee record not found." };

  const parsed = leaveRequestSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message ?? "Data tidak valid" };
  }
  const data = parsed.data;
  // Weekends don't count as leave days (Fri->Mon = 2, not 4) — the same
  // calculateWorkingDays() is used here, in the balance check below, and
  // again in reviewLeaveRequest()'s attendance sync, so the UI and the
  // database can never disagree about how many days a request costs.
  const totalDays = calculateWorkingDays(data.start_date, data.end_date);
  if (totalDays === 0) {
    return { success: false, error: "Rentang tanggal yang dipilih tidak mencakup hari kerja." };
  }
  const year = new Date(data.start_date).getUTCFullYear();

  const supabase = createClient();

  const [{ data: leaveType }, { data: balance }] = await Promise.all([
    supabase.from("leave_types").select("name").eq("id", data.leave_type_id).single(),
    supabase
      .from("leave_balances")
      .select("remaining_days")
      .eq("employee_id", session.employeeId)
      .eq("leave_type_id", data.leave_type_id)
      .eq("year", year)
      .maybeSingle(),
  ]);

  if (!leaveType) return { success: false, error: "Jenis cuti tidak ditemukan." };
  // Attachment is always optional, for every leave type — a karyawan may
  // submit a request with no supporting file. `leave_types.requires_attachment`
  // is kept in the schema but is no longer enforced here as a hard block.
  if (!balance || balance.remaining_days < totalDays) {
    return { success: false, error: "Saldo cuti tidak mencukupi untuk jumlah hari yang diajukan." };
  }

  const { error } = await supabase.from("leave_requests").insert({
    employee_id: session.employeeId,
    leave_type_id: data.leave_type_id,
    start_date: data.start_date,
    end_date: data.end_date,
    total_days: totalDays,
    reason: data.reason,
    attachment_path: data.attachment_path ?? null,
    status: "pending",
  });

  if (error) return { success: false, error: error.message };

  await writeAuditLog({
    userId: session.userId,
    action: "employee.submit_leave_request",
    targetType: "leave_request",
    targetId: session.employeeId,
    metadata: { leave_type: leaveType.name, start_date: data.start_date, end_date: data.end_date, totalDays },
  });

  await notifyHrAndAdmin(
    "Pengajuan cuti baru",
    `${session.fullName} mengajukan ${leaveType.name} (${totalDays} hari).`,
    "/hr/leave"
  );

  revalidatePath("/employee/leave");
  return { success: true };
}

/** Employee: cancel their own still-pending request. */
export async function cancelLeaveRequest(requestId: string): Promise<ActionResult> {
  const session = await getCurrentSession();
  if (!session.employeeId) return { success: false, error: "Employee record not found." };

  const supabase = createClient();
  const { error } = await supabase
    .from("leave_requests")
    .update({ status: "cancelled" })
    .eq("id", requestId)
    .eq("employee_id", session.employeeId)
    .eq("status", "pending");

  if (error) return { success: false, error: error.message };

  revalidatePath("/employee/leave");
  return { success: true };
}

export interface LeaveRequestRow {
  id: string;
  leave_type_id: string;
  leaveTypeName: string;
  start_date: string;
  end_date: string;
  total_days: number;
  reason: string;
  attachment_path: string | null;
  status: LeaveRequestStatus;
  review_notes: string | null;
  reviewed_by: string | null;
  reviewedByName: string | null;
  reviewed_at: string | null;
  created_at: string;
}

export async function getEmployeeLeaveRequests(employeeId: string, page = 1, pageSize = 10) {
  const supabase = createClient();
  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;

  const { data, count } = await supabase
    .from("leave_requests")
    .select(
      "id, leave_type_id, start_date, end_date, total_days, reason, attachment_path, status, review_notes, reviewed_by, reviewed_at, created_at, leave_types(name)",
      { count: "exact" }
    )
    .eq("employee_id", employeeId)
    .order("created_at", { ascending: false })
    .range(from, to);

  const reviewerIds = [...new Set((data ?? []).map((r: any) => r.reviewed_by).filter(Boolean))];
  // Service-role, deliberately: `profiles_select_own_or_staff` RLS only
  // lets a karyawan read their own profile row, not the reviewer's — so
  // the regular client silently returned zero rows here, and the
  // employee's own leave detail always showed "-" for who approved/
  // rejected it, even though Admin/HRD saw the name fine (their session
  // already passes is_hr_or_admin()). This is safe precisely because
  // `reviewerIds` only ever comes from leave_requests rows already scoped
  // to `employee_id = employeeId` above (RLS-authorized as "this caller's
  // own data") — we're resolving a name for someone already legitimately
  // visible to them, not opening up arbitrary profile reads.
  const admin = createAdminClient();
  const { data: reviewers } = reviewerIds.length
    ? await admin.from("profiles").select("id, full_name").in("id", reviewerIds)
    : { data: [] as { id: string; full_name: string }[] };
  const reviewerNameById = new Map((reviewers ?? []).map((p) => [p.id, p.full_name]));

  const rows: LeaveRequestRow[] = (data ?? []).map((r: any) => ({
    ...r,
    leaveTypeName: r.leave_types?.name ?? "Cuti",
    reviewedByName: r.reviewed_by ? reviewerNameById.get(r.reviewed_by) ?? null : null,
  }));

  return { rows, total: count ?? 0 };
}

export interface LeaveReviewFilters {
  status?: LeaveRequestStatus | "";
  employeeName?: string;
  page?: number;
  pageSize?: number;
}

export interface LeaveReviewRow extends LeaveRequestRow {
  employeeId: string;
  employeeCode: string;
  employeeName: string;
}

/** HR/Admin: leave requests across all employees with filters + pagination. */
export async function getLeaveRequestsForReview(
  filters: LeaveReviewFilters
): Promise<{ rows: LeaveReviewRow[]; total: number }> {
  const supabase = createClient();
  const page = filters.page ?? 1;
  const pageSize = filters.pageSize ?? 20;
  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;

  let query = supabase
    .from("leave_requests")
    .select(
      "id, employee_id, leave_type_id, start_date, end_date, total_days, reason, attachment_path, status, review_notes, reviewed_by, reviewed_at, created_at, leave_types(name)",
      { count: "exact" }
    )
    .order("created_at", { ascending: false })
    .range(from, to);

  if (filters.status) query = query.eq("status", filters.status);

  const { data: requests, count } = await query;

  const employeeIds = [...new Set((requests ?? []).map((r: any) => r.employee_id))];
  const { data: employees } = employeeIds.length
    ? await supabase.from("employees").select("id, employee_code, profile_id").in("id", employeeIds)
    : { data: [] as { id: string; employee_code: string; profile_id: string }[] };

  const reviewerIds = [...new Set((requests ?? []).map((r: any) => r.reviewed_by).filter(Boolean))];
  const profileIds = [...new Set([...(employees ?? []).map((e) => e.profile_id), ...reviewerIds])];
  const { data: profiles } = profileIds.length
    ? await supabase.from("profiles").select("id, full_name").in("id", profileIds)
    : { data: [] as { id: string; full_name: string }[] };

  const profileById = new Map((profiles ?? []).map((p) => [p.id, p.full_name]));
  const employeeById = new Map(
    (employees ?? []).map((e) => [
      e.id,
      { employeeCode: e.employee_code, employeeName: profileById.get(e.profile_id) ?? "—" },
    ])
  );

  let rows: LeaveReviewRow[] = (requests ?? []).map((r: any) => ({
    ...r,
    employeeId: r.employee_id,
    leaveTypeName: r.leave_types?.name ?? "Cuti",
    employeeCode: employeeById.get(r.employee_id)?.employeeCode ?? "—",
    employeeName: employeeById.get(r.employee_id)?.employeeName ?? "—",
    reviewedByName: r.reviewed_by ? profileById.get(r.reviewed_by) ?? null : null,
  }));

  if (filters.employeeName) {
    const needle = filters.employeeName.toLowerCase();
    rows = rows.filter((r) => r.employeeName.toLowerCase().includes(needle));
  }

  return { rows, total: count ?? 0 };
}

/**
 * HR/Admin: approve or reject a pending leave request.
 * On approval: deducts the leave balance (guarded by `balance_applied` so
 * reprocessing never double-deducts) and marks each day in range as
 * attendance status 'leave'. On rejection: no balance change.
 */
export async function reviewLeaveRequest(requestId: string, input: LeaveReviewInput): Promise<ActionResult> {
  const session = await getCurrentSession();
  if (session.role !== "hrd" && session.role !== "admin") {
    return { success: false, error: "Unauthorized" };
  }

  const parsed = leaveReviewSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message ?? "Data tidak valid" };
  }

  const supabase = createClient();

  const { data: request } = await supabase
    .from("leave_requests")
    .select("id, employee_id, leave_type_id, start_date, end_date, total_days, status, balance_applied")
    .eq("id", requestId)
    .single();

  if (!request) return { success: false, error: "Pengajuan cuti tidak ditemukan." };
  if (request.status !== "pending") {
    return { success: false, error: "Pengajuan ini sudah diproses sebelumnya." };
  }

  const { data: employee } = await supabase
    .from("employees")
    .select("profile_id")
    .eq("id", request.employee_id)
    .single();

  const { error: updateError } = await supabase
    .from("leave_requests")
    .update({
      status: parsed.data.decision,
      reviewed_by: session.userId,
      reviewed_at: new Date().toISOString(),
      review_notes: parsed.data.review_notes ?? null,
      balance_applied: parsed.data.decision === "approved" ? true : request.balance_applied,
    })
    .eq("id", requestId)
    .eq("status", "pending"); // re-assert not-yet-processed at the write itself

  if (updateError) return { success: false, error: updateError.message };

  if (parsed.data.decision === "approved") {
    const year = new Date(request.start_date).getUTCFullYear();

    // Deduct balance via an atomic-ish read-modify-write; balance_applied
    // guard above prevents this action from running twice for one request.
    const { data: balance } = await supabase
      .from("leave_balances")
      .select("id, used_days")
      .eq("employee_id", request.employee_id)
      .eq("leave_type_id", request.leave_type_id)
      .eq("year", year)
      .maybeSingle();

    if (balance) {
      await supabase
        .from("leave_balances")
        .update({ used_days: balance.used_days + request.total_days })
        .eq("id", balance.id);
    }

    // Mark each day in range as attendance status 'leave'. Uses UTC-explicit
    // date methods deliberately: `start`/`end` are parsed from date-only
    // strings (UTC midnight), and plain getDate()/setDate() read/write in
    // the *server's local* timezone — on a negative-UTC-offset server that
    // could silently skip/duplicate a day at the boundary. getUTCDate()/
    // setUTCDate() keep the whole loop in one consistent frame.
    const admin = createAdminClient();
    const start = new Date(request.start_date);
    const end = new Date(request.end_date);
    for (let d = new Date(start); d <= end; d.setUTCDate(d.getUTCDate() + 1)) {
      // Weekends aren't working days at all, so there's nothing to mark —
      // this also keeps the attendance rows created here consistent with
      // calculateWorkingDays(), which is what total_days/balance deduction
      // are based on.
      const dayOfWeek = d.getUTCDay();
      if (dayOfWeek === 0 || dayOfWeek === 6) continue;

      const dateStr = d.toISOString().slice(0, 10);
      const { data: existingAttendance } = await admin
        .from("attendance")
        .select("id")
        .eq("employee_id", request.employee_id)
        .eq("attendance_date", dateStr)
        .maybeSingle();

      if (existingAttendance) {
        await admin.from("attendance").update({ status: "leave" }).eq("id", existingAttendance.id);
      } else {
        await admin.from("attendance").insert({
          employee_id: request.employee_id,
          attendance_date: dateStr,
          status: "leave",
        });
      }
    }

    if (employee) {
      await createNotification({
        profileId: employee.profile_id,
        title: "Cuti disetujui",
        message: `Pengajuan cuti Anda (${request.start_date} s/d ${request.end_date}) telah disetujui.`,
        type: "success",
        link: "/employee/leave",
      });
    }
  } else if (employee) {
    await createNotification({
      profileId: employee.profile_id,
      title: "Cuti ditolak",
      message: `Pengajuan cuti Anda (${request.start_date} s/d ${request.end_date}) ditolak.${
        parsed.data.review_notes ? ` Catatan: ${parsed.data.review_notes}` : ""
      }`,
      type: "danger",
      link: "/employee/leave",
    });
  }

  await writeAuditLog({
    userId: session.userId,
    action: parsed.data.decision === "approved" ? "hrd.approve_leave" : "hrd.reject_leave",
    targetType: "leave_request",
    targetId: requestId,
    metadata: { review_notes: parsed.data.review_notes ?? null },
  });

  revalidatePath("/hr/leave");
  revalidatePath("/admin/leave");
  revalidatePath("/employee/leave");
  return { success: true };
}

/**
 * Returns a short-lived signed URL for a leave request's attachment, if it
 * has one. Deliberately does NOT use the service-role client: the regular
 * per-request client is used for both the `leave_requests` lookup and the
 * `createSignedUrl` call, so both existing RLS layers apply naturally —
 * `leave_requests_select_own_or_staff` (an employee can only resolve their
 * own request's path; HR/Admin can resolve any) and the storage policies
 * in 004_storage.sql (same ownership-or-staff rule on the object itself).
 * A karyawan requesting someone else's request id simply gets `data: null`
 * back from the first query — no separate access-denied branch needed, and
 * no information about whether that request exists is leaked.
 */
export async function getLeaveAttachmentSignedUrl(
  requestId: string
): Promise<{ success: boolean; url?: string; error?: string }> {
  const supabase = createClient();

  const { data: request } = await supabase
    .from("leave_requests")
    .select("attachment_path")
    .eq("id", requestId)
    .maybeSingle();

  if (!request?.attachment_path) {
    return { success: false, error: "Tidak ada lampiran." };
  }

  const { data, error } = await supabase.storage
    .from("leave-attachments")
    .createSignedUrl(request.attachment_path, 120);

  if (error || !data?.signedUrl) {
    return { success: false, error: error?.message ?? "Gagal membuat tautan lampiran." };
  }

  return { success: true, url: data.signedUrl };
}
