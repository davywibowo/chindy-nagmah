"use client";

import { useState } from "react";
import { StatusBadge } from "@/components/ui/status-badge";
import { formatDate } from "@/lib/utils";
import { LeaveRequestDetailDialog } from "@/components/leave/leave-request-detail-dialog";
import type { LeaveRequestRow } from "@/services/leave";

export function LeaveRequestList({ rows }: { rows: LeaveRequestRow[] }) {
  const [selected, setSelected] = useState<LeaveRequestRow | null>(null);

  return (
    <>
      <div className="card divide-y divide-surface-border">
        {rows.length === 0 && (
          <p className="px-4 py-10 text-center text-sm text-ink-300">Belum ada pengajuan cuti.</p>
        )}
        {rows.map((row) => (
          <div key={row.id} className="flex items-center justify-between gap-3 px-4 py-3.5">
            <div className="min-w-0">
              <p className="truncate font-medium text-ink-900">{row.leaveTypeName}</p>
              <p className="mt-0.5 text-sm text-ink-500">
                {formatDate(row.start_date)} – {formatDate(row.end_date)} · {row.total_days} hari
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-3">
              <StatusBadge status={row.status} />
              <button
                onClick={() => setSelected(row)}
                className="text-xs font-medium text-accent-600 hover:underline"
              >
                Detail
              </button>
            </div>
          </div>
        ))}
      </div>

      {selected && <LeaveRequestDetailDialog request={selected} onClose={() => setSelected(null)} />}
    </>
  );
}
