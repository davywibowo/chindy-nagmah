import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { StatusBadge } from "@/components/ui/status-badge";
import { formatDate, formatTime, cn } from "@/lib/utils";
import type { AttendanceMonitorRow } from "@/services/attendance";

interface AttendanceMonitorTableProps {
  rows: AttendanceMonitorRow[];
  total: number;
  page: number;
  pageSize: number;
  basePath: string;
  queryString: string;
}

export function AttendanceMonitorTable({
  rows,
  total,
  page,
  pageSize,
  basePath,
  queryString,
}: AttendanceMonitorTableProps) {
  const totalPages = Math.max(Math.ceil(total / pageSize), 1);

  function pageHref(p: number) {
    const params = new URLSearchParams(queryString);
    params.set("page", String(p));
    return `${basePath}?${params.toString()}`;
  }

  return (
    <div className="card overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[680px] text-left text-sm">
          <thead className="border-b border-surface-border bg-surface-muted text-ink-500">
            <tr>
              <th className="px-4 py-3 font-medium">Employee ID</th>
              <th className="px-4 py-3 font-medium">Nama</th>
              <th className="px-4 py-3 font-medium">Tanggal</th>
              <th className="px-4 py-3 font-medium">Check In</th>
              <th className="px-4 py-3 font-medium">Check Out</th>
              <th className="px-4 py-3 font-medium">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-surface-border">
            {rows.length === 0 && (
              <tr>
                <td colSpan={6} className="px-4 py-10 text-center text-ink-300">
                  Tidak ada data absensi untuk filter ini.
                </td>
              </tr>
            )}
            {rows.map((row) => (
              <tr key={row.id}>
                <td className="whitespace-nowrap px-4 py-3 font-mono text-xs text-ink-700">
                  {row.employeeCode}
                </td>
                <td className="whitespace-nowrap px-4 py-3 font-medium text-ink-900">{row.employeeName}</td>
                <td className="whitespace-nowrap px-4 py-3 text-ink-500">{formatDate(row.attendance_date)}</td>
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

      <div className="flex items-center justify-between border-t border-surface-border px-4 py-3 text-sm text-ink-500">
        <span>
          Halaman {page} dari {totalPages} · {total} data
        </span>
        <div className="flex gap-2">
          <Link
            href={pageHref(Math.max(page - 1, 1))}
            className={cn("btn-secondary !px-2.5 !py-1.5", page <= 1 && "pointer-events-none opacity-40")}
          >
            <ChevronLeft className="h-4 w-4" />
          </Link>
          <Link
            href={pageHref(Math.min(page + 1, totalPages))}
            className={cn(
              "btn-secondary !px-2.5 !py-1.5",
              page >= totalPages && "pointer-events-none opacity-40"
            )}
          >
            <ChevronRight className="h-4 w-4" />
          </Link>
        </div>
      </div>
    </div>
  );
}
