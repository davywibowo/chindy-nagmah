import { getAttendanceMonitor } from "@/services/attendance";
import { AttendanceMonitorFilters } from "@/components/attendance/attendance-monitor-filters";
import { AttendanceMonitorTable } from "@/components/attendance/attendance-monitor-table";
import type { AttendanceStatus } from "@/types";

const PAGE_SIZE = 20;

export default async function AdminAttendancePage({
  searchParams,
}: {
  searchParams: { name?: string; status?: string; from?: string; to?: string; page?: string };
}) {
  const page = Number(searchParams.page ?? "1") || 1;

  const { rows, total } = await getAttendanceMonitor({
    employeeName: searchParams.name,
    status: (searchParams.status as AttendanceStatus) || "",
    dateFrom: searchParams.from,
    dateTo: searchParams.to,
    page,
    pageSize: PAGE_SIZE,
  });

  const queryString = new URLSearchParams({
    ...(searchParams.name && { name: searchParams.name }),
    ...(searchParams.status && { status: searchParams.status }),
    ...(searchParams.from && { from: searchParams.from }),
    ...(searchParams.to && { to: searchParams.to }),
  }).toString();

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-xl font-semibold text-ink-900">Absensi Karyawan</h2>
        <p className="text-sm text-ink-500">Monitoring kehadiran seluruh karyawan.</p>
      </div>

      <AttendanceMonitorFilters />

      <AttendanceMonitorTable
        rows={rows}
        total={total}
        page={page}
        pageSize={PAGE_SIZE}
        basePath="/admin/attendance"
        queryString={queryString}
      />
    </div>
  );
}
