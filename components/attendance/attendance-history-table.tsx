import { StatusBadge } from "@/components/ui/status-badge";
import { formatDate, formatTime } from "@/lib/utils";
import type { AttendanceRow } from "@/services/attendance";

export function AttendanceHistoryTable({ rows }: { rows: AttendanceRow[] }) {
  return (
    <div className="card overflow-x-auto">
      <table className="w-full min-w-[480px] text-left text-sm">
        <thead className="border-b border-surface-border bg-surface-muted text-ink-500">
          <tr>
            <th className="px-4 py-3 font-medium">Tanggal</th>
            <th className="px-4 py-3 font-medium">Check In</th>
            <th className="px-4 py-3 font-medium">Check Out</th>
            <th className="px-4 py-3 font-medium">Status</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-surface-border">
          {rows.length === 0 && (
            <tr>
              <td colSpan={4} className="px-4 py-10 text-center text-ink-300">
                Belum ada riwayat absensi.
              </td>
            </tr>
          )}
          {rows.map((row) => (
            <tr key={row.id}>
              <td className="whitespace-nowrap px-4 py-3 text-ink-900">{formatDate(row.attendance_date)}</td>
              <td className="whitespace-nowrap px-4 py-3 text-ink-500">
                {row.check_in ? formatTime(row.check_in) : "--"}
              </td>
              <td className="whitespace-nowrap px-4 py-3 text-ink-500">
                {row.check_out ? formatTime(row.check_out) : "--"}
              </td>
              <td className="whitespace-nowrap px-4 py-3">
                <StatusBadge status={row.status} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
