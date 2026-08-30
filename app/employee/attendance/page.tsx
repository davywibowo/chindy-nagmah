import { getCurrentSession } from "@/services/session";
import { getEmployeeAttendanceHistory } from "@/services/attendance";
import { AttendanceHistoryTable } from "@/components/attendance/attendance-history-table";

// Check-in/out itself now lives on the dashboard (the first thing an
// employee sees on login) — this page is history only.
export default async function EmployeeAttendancePage({
  searchParams,
}: {
  searchParams: { page?: string };
}) {
  const session = await getCurrentSession();
  const page = Number(searchParams.page ?? "1") || 1;

  if (!session.employeeId) {
    return (
      <div className="card p-6 text-sm text-ink-500">
        Data karyawan Anda belum lengkap. Hubungi HRD untuk melengkapi profil.
      </div>
    );
  }

  const history = await getEmployeeAttendanceHistory(session.employeeId, page);

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-xl font-semibold text-ink-900">Riwayat Absensi</h2>
        <p className="text-sm text-ink-500">Check-in dan check-out dilakukan dari Dashboard.</p>
      </div>

      <AttendanceHistoryTable rows={history.rows} />
    </div>
  );
}
