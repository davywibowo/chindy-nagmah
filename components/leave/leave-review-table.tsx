"use client";

import { useState } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { StatusBadge } from "@/components/ui/status-badge";
import { formatDate, cn } from "@/lib/utils";
import { LeaveReviewDialog } from "@/components/leave/leave-review-dialog";
import { LeaveRequestDetailDialog } from "@/components/leave/leave-request-detail-dialog";
import type { LeaveReviewRow } from "@/services/leave";

interface LeaveReviewTableProps {
  rows: LeaveReviewRow[];
  total: number;
  page: number;
  pageSize: number;
  basePath: string;
  queryString: string;
}

export function LeaveReviewTable({ rows, total, page, pageSize, basePath, queryString }: LeaveReviewTableProps) {
  const [reviewing, setReviewing] = useState<LeaveReviewRow | null>(null);
  const [viewingDetail, setViewingDetail] = useState<LeaveReviewRow | null>(null);
  const totalPages = Math.max(Math.ceil(total / pageSize), 1);

  function pageHref(p: number) {
    const params = new URLSearchParams(queryString);
    params.set("page", String(p));
    return `${basePath}?${params.toString()}`;
  }

  return (
    <>
      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] text-left text-sm">
            <thead className="border-b border-surface-border bg-surface-muted text-ink-500">
              <tr>
                <th className="px-4 py-3 font-medium">Karyawan</th>
                <th className="px-4 py-3 font-medium">Jenis Cuti</th>
                <th className="px-4 py-3 font-medium">Tanggal</th>
                <th className="px-4 py-3 font-medium">Hari</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-surface-border">
              {rows.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-ink-300">
                    Tidak ada pengajuan cuti untuk filter ini.
                  </td>
                </tr>
              )}
              {rows.map((row) => (
                <tr key={row.id}>
                  <td className="whitespace-nowrap px-4 py-3">
                    <p className="font-medium text-ink-900">{row.employeeName}</p>
                    <p className="font-mono text-xs text-ink-300">{row.employeeCode}</p>
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-ink-500">{row.leaveTypeName}</td>
                  <td className="whitespace-nowrap px-4 py-3 text-ink-500">
                    {formatDate(row.start_date)} – {formatDate(row.end_date)}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-ink-500">{row.total_days}</td>
                  <td className="whitespace-nowrap px-4 py-3">
                    <StatusBadge status={row.status} />
                  </td>
                  <td className="whitespace-nowrap px-4 py-3">
                    {row.status === "pending" ? (
                      <button
                        onClick={() => setReviewing(row)}
                        className="text-xs font-medium text-accent-600 hover:underline"
                      >
                        Tinjau
                      </button>
                    ) : (
                      <button
                        onClick={() => setViewingDetail(row)}
                        className="text-xs font-medium text-ink-500 hover:underline"
                      >
                        Detail
                      </button>
                    )}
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

      {reviewing && <LeaveReviewDialog request={reviewing} onClose={() => setReviewing(null)} />}
      {viewingDetail && (
        <LeaveRequestDetailDialog
          request={viewingDetail}
          onClose={() => setViewingDetail(null)}
          employeeName={viewingDetail.employeeName}
          employeeCode={viewingDetail.employeeCode}
          showCancelAction={false}
        />
      )}
    </>
  );
}
