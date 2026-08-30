"use client";

import { useRouter, useSearchParams, usePathname } from "next/navigation";
import { useState, useTransition } from "react";
import { Search, Download, Loader2 } from "lucide-react";
import { exportAttendanceCsv } from "@/services/attendance";
import type { AttendanceStatus } from "@/types";

export function AttendanceMonitorFilters() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [isPending, startTransition] = useTransition();
  const [exporting, setExporting] = useState(false);

  const [name, setName] = useState(searchParams.get("name") ?? "");

  function updateParam(key: string, value: string) {
    const params = new URLSearchParams(searchParams.toString());
    if (value) params.set(key, value);
    else params.delete(key);
    params.delete("page"); // reset pagination on filter change
    startTransition(() => router.push(`${pathname}?${params.toString()}`));
  }

  async function handleExport() {
    setExporting(true);
    try {
      const csv = await exportAttendanceCsv({
        employeeName: searchParams.get("name") ?? undefined,
        status: (searchParams.get("status") as AttendanceStatus) || undefined,
        dateFrom: searchParams.get("from") ?? undefined,
        dateTo: searchParams.get("to") ?? undefined,
      });
      const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `attendance-${new Date().toISOString().slice(0, 10)}.csv`;
      a.click();
      URL.revokeObjectURL(url);
    } finally {
      setExporting(false);
    }
  }

  return (
    <div className="card flex flex-col gap-3 p-4 md:flex-row md:items-center md:justify-between">
      <div className="flex flex-1 flex-col gap-3 md:flex-row md:items-center">
        <div className="relative flex-1 md:max-w-xs">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-300" />
          <input
            className="input pl-9"
            placeholder="Cari nama karyawan…"
            value={name}
            onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && updateParam("name", name)}
            onBlur={() => updateParam("name", name)}
          />
        </div>

        <select
          className="input md:w-40"
          value={searchParams.get("status") ?? ""}
          onChange={(e) => updateParam("status", e.target.value)}
        >
          <option value="">Semua Status</option>
          <option value="present">Hadir</option>
          <option value="late">Terlambat</option>
          <option value="absent">Tidak Hadir</option>
          <option value="leave">Cuti</option>
          <option value="permission">Izin</option>
        </select>

        <input
          type="date"
          className="input md:w-40"
          value={searchParams.get("from") ?? ""}
          onChange={(e) => updateParam("from", e.target.value)}
        />
        <input
          type="date"
          className="input md:w-40"
          value={searchParams.get("to") ?? ""}
          onChange={(e) => updateParam("to", e.target.value)}
        />
      </div>

      <button onClick={handleExport} disabled={exporting} className="btn-secondary whitespace-nowrap">
        {exporting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
        Export CSV
      </button>

      {isPending && <span className="sr-only">Memuat…</span>}
    </div>
  );
}
