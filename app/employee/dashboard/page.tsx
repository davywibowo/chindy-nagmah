import { Palmtree, Wallet, Bell } from "lucide-react";
import { StatCard } from "@/components/ui/stat-card";
import { getCurrentSession } from "@/services/session";
import { getEmployeeDashboardData } from "@/services/dashboard";
import { getActiveOfficeLocation } from "@/services/office-location";
import { CheckInCard } from "@/components/attendance/check-in-card";
import { JAKARTA_TIMEZONE } from "@/lib/utils";

export default async function EmployeeDashboardPage() {
  const session = await getCurrentSession();

  if (!session.employeeId) {
    return (
      <div className="card p-6 text-sm text-ink-500">
        Data karyawan Anda belum lengkap. Hubungi HRD untuk melengkapi profil.
      </div>
    );
  }

  const [data, officeLocation] = await Promise.all([
    getEmployeeDashboardData(session.employeeId, session.userId),
    getActiveOfficeLocation(),
  ]);
  const totalRemainingLeave = data.leaveBalanceSummary.reduce((sum, b) => sum + b.remaining, 0);

  // Computed here (Server Component, Asia/Jakarta pinned) rather than in
  // the Client Component below, so the exact same string is what the
  // server renders AND what the client's first render sees — no
  // recomputation, no chance of a hydration mismatch.
  const dateLabel = new Intl.DateTimeFormat("id-ID", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: JAKARTA_TIMEZONE,
  }).format(new Date());

  return (
    <div className="space-y-6">
      <div className="mx-auto max-w-sm md:mx-0">
        <CheckInCard
          fullName={session.fullName}
          officeLocation={officeLocation}
          dateLabel={dateLabel}
          todayAttendance={{
            check_in: data.todayAttendance.checkIn,
            check_out: data.todayAttendance.checkOut,
            status: data.todayAttendance.status,
            check_in_ip: data.todayAttendance.checkInIp,
          }}
        />
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <StatCard label="Saldo Cuti" value={`${totalRemainingLeave} hari`} icon={Palmtree} tone="info" />
        <StatCard
          label="Slip Gaji Terbaru"
          value={data.latestPayslipPeriod ?? "Belum ada"}
          icon={Wallet}
        />
        <StatCard label="Notifikasi Belum Dibaca" value={data.unreadNotifications} icon={Bell} tone="warning" />
      </div>

      {!data.todayAttendance.checkIn && (
        <div className="card flex flex-col items-start justify-between gap-3 p-5 sm:flex-row sm:items-center">
          <div>
            <p className="font-medium text-ink-900">Tidak bisa hadir hari ini?</p>
            <p className="text-sm text-ink-500">Ajukan permohonan cuti, sakit, atau izin dari menu Cuti.</p>
          </div>
          <a href="/employee/leave" className="btn-secondary whitespace-nowrap">
            Ajukan Cuti
          </a>
        </div>
      )}
    </div>
  );
}
