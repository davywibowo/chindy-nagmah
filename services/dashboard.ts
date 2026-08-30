import { createClient } from "@/lib/supabase/server";
import { getJakartaDateString, getJakartaYear } from "@/lib/utils";

export interface AdminDashboardStats {
  totalEmployees: number;
  totalHrd: number;
  totalAdmin: number;
  activeEmployees: number;
  inactiveEmployees: number;
}

export async function getAdminDashboardStats(): Promise<AdminDashboardStats> {
  const supabase = createClient();

  const [{ count: totalEmployees }, { count: totalHrd }, { count: totalAdmin }, { count: activeEmployees }, { count: inactiveEmployees }] =
    await Promise.all([
      supabase.from("profiles").select("*", { count: "exact", head: true }).eq("role", "karyawan"),
      supabase.from("profiles").select("*", { count: "exact", head: true }).eq("role", "hrd"),
      supabase.from("profiles").select("*", { count: "exact", head: true }).eq("role", "admin"),
      supabase
        .from("employees")
        .select("*", { count: "exact", head: true })
        .eq("employment_status", "active"),
      supabase
        .from("employees")
        .select("*", { count: "exact", head: true })
        .neq("employment_status", "active"),
    ]);

  return {
    totalEmployees: totalEmployees ?? 0,
    totalHrd: totalHrd ?? 0,
    totalAdmin: totalAdmin ?? 0,
    activeEmployees: activeEmployees ?? 0,
    inactiveEmployees: inactiveEmployees ?? 0,
  };
}

export interface HrDashboardStats {
  totalEmployees: number;
  presentToday: number;
  lateToday: number;
  absentToday: number;
  onLeaveToday: number;
  pendingLeaveRequests: number;
}

export async function getHrDashboardStats(): Promise<HrDashboardStats> {
  const supabase = createClient();
  const today = getJakartaDateString(); // Asia/Jakarta "today", not the server's UTC date

  const [
    { count: totalEmployees },
    { count: presentToday },
    { count: lateToday },
    { count: onLeaveToday },
    { count: pendingLeaveRequests },
  ] = await Promise.all([
    supabase
      .from("employees")
      .select("*", { count: "exact", head: true })
      .eq("employment_status", "active"),
    supabase
      .from("attendance")
      .select("*", { count: "exact", head: true })
      .eq("attendance_date", today)
      .eq("status", "present"),
    supabase
      .from("attendance")
      .select("*", { count: "exact", head: true })
      .eq("attendance_date", today)
      .eq("status", "late"),
    supabase
      .from("attendance")
      .select("*", { count: "exact", head: true })
      .eq("attendance_date", today)
      .eq("status", "leave"),
    supabase
      .from("leave_requests")
      .select("*", { count: "exact", head: true })
      .eq("status", "pending"),
  ]);

  const attended = (presentToday ?? 0) + (lateToday ?? 0);
  const absentToday = Math.max((totalEmployees ?? 0) - attended - (onLeaveToday ?? 0), 0);

  return {
    totalEmployees: totalEmployees ?? 0,
    presentToday: presentToday ?? 0,
    lateToday: lateToday ?? 0,
    absentToday,
    onLeaveToday: onLeaveToday ?? 0,
    pendingLeaveRequests: pendingLeaveRequests ?? 0,
  };
}

export interface EmployeeDashboardData {
  todayAttendance: {
    checkIn: string | null;
    checkOut: string | null;
    status: string | null;
    checkInIp: string | null;
  };
  leaveBalanceSummary: { leaveType: string; remaining: number }[];
  latestPayslipPeriod: string | null;
  unreadNotifications: number;
}

export async function getEmployeeDashboardData(employeeId: string, profileId: string): Promise<EmployeeDashboardData> {
  const supabase = createClient();
  const today = getJakartaDateString(); // Asia/Jakarta "today", not the server's UTC date
  const currentYear = getJakartaYear();

  const [{ data: attendance }, { data: balances }, { data: payroll }, { count: unread }] =
    await Promise.all([
      supabase
        .from("attendance")
        .select("check_in, check_out, status, check_in_ip")
        .eq("employee_id", employeeId)
        .eq("attendance_date", today)
        .maybeSingle(),
      supabase
        .from("leave_balances")
        .select("remaining_days, leave_types(name)")
        .eq("employee_id", employeeId)
        .eq("year", currentYear),
      supabase
        .from("payrolls")
        .select("payroll_period")
        .eq("employee_id", employeeId)
        .eq("status", "published")
        .order("payroll_period", { ascending: false })
        .limit(1)
        .maybeSingle(),
      supabase
        .from("notifications")
        .select("*", { count: "exact", head: true })
        .eq("profile_id", profileId)
        .eq("is_read", false),
    ]);

  return {
    todayAttendance: {
      checkIn: attendance?.check_in ?? null,
      checkOut: attendance?.check_out ?? null,
      status: attendance?.status ?? null,
      checkInIp: (attendance as any)?.check_in_ip ?? null,
    },
    leaveBalanceSummary: (balances ?? []).map((b: any) => ({
      leaveType: b.leave_types?.name ?? "Leave",
      remaining: b.remaining_days,
    })),
    latestPayslipPeriod: payroll?.payroll_period ?? null,
    unreadNotifications: unread ?? 0,
  };
}
