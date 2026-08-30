"use server";

import { headers } from "next/headers";
import { createClient, createAdminClient } from "@/lib/supabase/server";
import { getCurrentSession, requireRole } from "@/services/session";
import { getActiveOfficeLocation } from "@/services/office-location";
import { checkInSchema, checkOutSchema, type CheckInInput, type CheckOutInput } from "@/lib/validation";
import { writeAuditLog } from "@/services/audit";
import { distanceInMeters, getJakartaDateString, getJakartaTimeParts } from "@/lib/utils";
import { revalidatePath } from "next/cache";
import type { AttendanceStatus } from "@/types";

// GPS fixes worse than this (meters) are rejected outright — too unreliable
// to trust for a radius check. This does not claim to prevent mock-GPS apps;
// it only filters out obviously poor-quality readings.
const MAX_ACCEPTABLE_ACCURACY_METERS = 150;

interface ActionResult {
  success: boolean;
  error?: string;
}

// Always Asia/Jakarta's calendar date, not the server's — see
// getJakartaDateString() in lib/utils.ts for why `toISOString()` was wrong.
function todayDateString() {
  return getJakartaDateString();
}

async function getRequestMeta() {
  const h = headers();
  const forwardedFor = h.get("x-forwarded-for");
  const ip = forwardedFor ? forwardedFor.split(",")[0]?.trim() : h.get("x-real-ip");
  const userAgent = h.get("user-agent");
  return { ip: ip || null, userAgent: userAgent || null };
}

async function getAttendanceRules() {
  // system_settings is admin-only under RLS; read via the service-role
  // client since this is a trusted server-side computation, not a
  // client-controlled value.
  const admin = createAdminClient();
  const { data } = await admin
    .from("system_settings")
    .select("key, value")
    .in("key", ["work_start_time", "late_tolerance_minutes"]);

  const map = new Map((data ?? []).map((row) => [row.key, row.value]));
  const workStartTime = (map.get("work_start_time") as string) ?? "08:00";
  const lateToleranceMinutes = (map.get("late_tolerance_minutes") as number) ?? 15;
  return { workStartTime, lateToleranceMinutes };
}

// Compares minute-of-day in Asia/Jakarta on both sides — never touches
// Date.prototype.getHours()/setHours(), which operate in the *server's*
// local timezone and previously made "late" silently wrong on any server
// not already running in WIB (e.g. a server on UTC would compare against
// "08:00" as if it meant 08:00 UTC = 15:00 WIB).
async function computeAttendanceStatus(checkInTime: Date): Promise<AttendanceStatus> {
  const { workStartTime, lateToleranceMinutes } = await getAttendanceRules();
  const [startHour, startMinute] = workStartTime.split(":").map(Number);
  const deadlineMinuteOfDay = (startHour ?? 8) * 60 + (startMinute ?? 0) + lateToleranceMinutes;

  const { hour, minute } = getJakartaTimeParts(checkInTime);
  const checkInMinuteOfDay = hour * 60 + minute;

  return checkInMinuteOfDay > deadlineMinuteOfDay ? "late" : "present";
}

/**
 * Validates the submitted GPS reading against accuracy and office-radius
 * rules. Always the authoritative check — the client-side distance shown
 * in the UI is only a convenience hint and is never trusted here.
 *
 * The distance is compared against `radius_meters + accuracy`, not the
 * raw radius. This is not a security relaxation: `accuracy` is the
 * device's own reported margin of error for the coordinate it gave us
 * (already capped at MAX_ACCEPTABLE_ACCURACY_METERS above), so an
 * employee standing exactly at the configured office point can still get
 * a GPS fix that reads a few dozen meters off. Comparing against the raw
 * radius alone would reject genuine at-the-office check-ins purely due to
 * ordinary GPS noise. The distance itself is still always recomputed
 * server-side from the coordinates actually submitted.
 */
async function validateLocation(input: CheckInInput | CheckOutInput): Promise<{ ok: true } | { ok: false; error: string }> {
  if (input.accuracy !== undefined && input.accuracy > MAX_ACCEPTABLE_ACCURACY_METERS) {
    return { ok: false, error: "GPS accuracy is too low. Please try again in an open area." };
  }

  const office = await getActiveOfficeLocation();
  if (!office) {
    return { ok: false, error: "Office location is not configured. Contact Admin." };
  }

  const distance = distanceInMeters(input.latitude, input.longitude, office.latitude, office.longitude);
  const allowedRadius = office.radius_meters + (input.accuracy ?? 0);
  if (distance > allowedRadius) {
    return { ok: false, error: "You are outside the office radius." };
  }

  return { ok: true };
}

export async function checkIn(input: CheckInInput): Promise<ActionResult> {
  const session = await getCurrentSession();
  if (!session.employeeId) return { success: false, error: "Employee record not found." };

  const parsed = checkInSchema.safeParse(input);
  if (!parsed.success) return { success: false, error: "Invalid location data." };

  const supabase = createClient();
  const today = todayDateString();

  // Defense-in-depth: a resigned/deactivated employee already can't reach
  // this action at all, since middleware/getCurrentSession() blocks any
  // profile with is_active = false before rendering the attendance page
  // in the first place. This check guards against employment_status and
  // is_active ever getting out of sync (e.g. a manual DB edit), rather
  // than relying on that one gate alone.
  const { data: employeeStatus } = await supabase
    .from("employees")
    .select("employment_status")
    .eq("id", session.employeeId)
    .maybeSingle();

  if (employeeStatus?.employment_status !== "active") {
    return { success: false, error: "Akun karyawan tidak aktif. Absensi tidak dapat dilakukan." };
  }

  // Server is the source of truth here — this is checked before location
  // validation and can't be bypassed by a manipulated client, since it
  // never depends on anything the client sent.
  const { data: activeLeave } = await supabase
    .from("leave_requests")
    .select("id")
    .eq("employee_id", session.employeeId)
    .eq("status", "approved")
    .lte("start_date", today)
    .gte("end_date", today)
    .maybeSingle();

  if (activeLeave) {
    return { success: false, error: "Anda sedang dalam masa cuti dan tidak dapat melakukan absensi." };
  }

  const locationCheck = await validateLocation(parsed.data);
  if (!locationCheck.ok) return { success: false, error: locationCheck.error };

  const { data: existing } = await supabase
    .from("attendance")
    .select("id, check_in")
    .eq("employee_id", session.employeeId)
    .eq("attendance_date", today)
    .maybeSingle();

  if (existing?.check_in) {
    return { success: false, error: "You have already checked in today." };
  }

  const now = new Date();
  const status = await computeAttendanceStatus(now);
  const { ip, userAgent } = await getRequestMeta();

  const payload = {
    employee_id: session.employeeId,
    attendance_date: today,
    check_in: now.toISOString(),
    check_in_latitude: parsed.data.latitude,
    check_in_longitude: parsed.data.longitude,
    check_in_accuracy: parsed.data.accuracy ?? null,
    check_in_ip: ip,
    check_in_device: userAgent,
    status,
  };

  const { error } = existing
    ? await supabase.from("attendance").update(payload).eq("id", existing.id)
    : await supabase.from("attendance").insert(payload);

  if (error) return { success: false, error: error.message };

  await writeAuditLog({
    userId: session.userId,
    action: "employee.check_in",
    targetType: "attendance",
    targetId: session.employeeId,
    metadata: { status, latitude: parsed.data.latitude, longitude: parsed.data.longitude },
    ipAddress: ip,
  });

  revalidatePath("/employee/dashboard");
  revalidatePath("/employee/attendance");
  return { success: true };
}

export async function checkOut(input: CheckOutInput): Promise<ActionResult> {
  const session = await getCurrentSession();
  if (!session.employeeId) return { success: false, error: "Employee record not found." };

  const parsed = checkOutSchema.safeParse(input);
  if (!parsed.success) return { success: false, error: "Invalid location data." };

  const locationCheck = await validateLocation(parsed.data);
  if (!locationCheck.ok) return { success: false, error: locationCheck.error };

  const supabase = createClient();
  const today = todayDateString();

  const { data: existing } = await supabase
    .from("attendance")
    .select("id, check_in, check_out")
    .eq("employee_id", session.employeeId)
    .eq("attendance_date", today)
    .maybeSingle();

  if (!existing?.check_in) {
    return { success: false, error: "You have not checked in today." };
  }
  if (existing.check_out) {
    return { success: false, error: "You have already checked out today." };
  }

  const now = new Date();
  const { ip, userAgent } = await getRequestMeta();

  const { error } = await supabase
    .from("attendance")
    .update({
      check_out: now.toISOString(),
      check_out_latitude: parsed.data.latitude,
      check_out_longitude: parsed.data.longitude,
      check_out_accuracy: parsed.data.accuracy ?? null,
      check_out_ip: ip,
      check_out_device: userAgent,
    })
    .eq("id", existing.id);

  if (error) return { success: false, error: error.message };

  await writeAuditLog({
    userId: session.userId,
    action: "employee.check_out",
    targetType: "attendance",
    targetId: session.employeeId,
    metadata: { latitude: parsed.data.latitude, longitude: parsed.data.longitude },
    ipAddress: ip,
  });

  revalidatePath("/employee/dashboard");
  revalidatePath("/employee/attendance");
  return { success: true };
}

export interface AttendanceRow {
  id: string;
  attendance_date: string;
  check_in: string | null;
  check_out: string | null;
  status: AttendanceStatus;
  check_in_latitude: number | null;
  check_in_longitude: number | null;
}

export async function getEmployeeAttendanceHistory(
  employeeId: string,
  page = 1,
  pageSize = 15
): Promise<{ rows: AttendanceRow[]; total: number }> {
  const supabase = createClient();
  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;

  const { data, count } = await supabase
    .from("attendance")
    .select("id, attendance_date, check_in, check_out, status, check_in_latitude, check_in_longitude", {
      count: "exact",
    })
    .eq("employee_id", employeeId)
    .order("attendance_date", { ascending: false })
    .range(from, to);

  return { rows: data ?? [], total: count ?? 0 };
}

export interface AttendanceMonitorFilters {
  employeeName?: string;
  status?: AttendanceStatus | "";
  dateFrom?: string;
  dateTo?: string;
  page?: number;
  pageSize?: number;
}

export interface AttendanceMonitorRow extends AttendanceRow {
  employeeCode: string;
  employeeName: string;
}

/** HR/Admin: attendance across all employees with search/filter/pagination. */
export async function getAttendanceMonitor(
  filters: AttendanceMonitorFilters
): Promise<{ rows: AttendanceMonitorRow[]; total: number }> {
  const supabase = createClient();
  const page = filters.page ?? 1;
  const pageSize = filters.pageSize ?? 20;
  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;

  let query = supabase
    .from("attendance")
    .select(
      "id, employee_id, attendance_date, check_in, check_out, status, check_in_latitude, check_in_longitude",
      { count: "exact" }
    )
    .order("attendance_date", { ascending: false })
    .range(from, to);

  if (filters.status) query = query.eq("status", filters.status);
  if (filters.dateFrom) query = query.gte("attendance_date", filters.dateFrom);
  if (filters.dateTo) query = query.lte("attendance_date", filters.dateTo);

  const { data: attendanceRows, count } = await query;

  const employeeIds = [...new Set((attendanceRows ?? []).map((r) => r.employee_id))];
  const { data: employees } = employeeIds.length
    ? await supabase.from("employees").select("id, employee_code, profile_id").in("id", employeeIds)
    : { data: [] as { id: string; employee_code: string; profile_id: string }[] };

  const profileIds = [...new Set((employees ?? []).map((e) => e.profile_id))];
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

  let rows: AttendanceMonitorRow[] = (attendanceRows ?? []).map((r) => ({
    ...r,
    employeeCode: employeeById.get(r.employee_id)?.employeeCode ?? "—",
    employeeName: employeeById.get(r.employee_id)?.employeeName ?? "—",
  }));

  // Name search applied in-memory post-join since it spans two tables;
  // dataset per page is small (<=20) so this is cheap. For very large
  // orgs this would move to a Postgres view/function instead.
  if (filters.employeeName) {
    const needle = filters.employeeName.toLowerCase();
    rows = rows.filter((r) => r.employeeName.toLowerCase().includes(needle));
  }

  return { rows, total: count ?? 0 };
}

/** HR/Admin: export filtered attendance (capped) as CSV text. */
export async function exportAttendanceCsv(filters: AttendanceMonitorFilters): Promise<string> {
  const session = await getCurrentSession();
  if (session.role !== "admin" && session.role !== "hrd") {
    throw new Error("Unauthorized");
  }

  const { rows } = await getAttendanceMonitor({ ...filters, page: 1, pageSize: 1000 });

  const header = ["Employee ID", "Nama", "Tanggal", "Check In", "Check Out", "Status"];
  const lines = rows.map((r) =>
    [
      r.employeeCode,
      r.employeeName,
      r.attendance_date,
      r.check_in ?? "",
      r.check_out ?? "",
      r.status,
    ]
      .map((v) => `"${String(v).replace(/"/g, '""')}"`)
      .join(",")
  );

  return [header.join(","), ...lines].join("\n");
}
