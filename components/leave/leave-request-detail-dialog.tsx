"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, X } from "lucide-react";
import { StatusBadge } from "@/components/ui/status-badge";
import { formatDate, formatDateTime } from "@/lib/utils";
import { cancelLeaveRequest } from "@/services/leave";
import { LeaveAttachmentLink } from "@/components/leave/leave-attachment-link";
import type { LeaveRequestRow } from "@/services/leave";

interface LeaveRequestDetailDialogProps {
  request: LeaveRequestRow;
  onClose: () => void;
  /** Shown when opened from an HR/Admin list spanning multiple employees. */
  employeeName?: string;
  employeeCode?: string;
  /**
   * The "Batalkan Pengajuan" action only makes sense for the employee
   * viewing their own still-pending request — cancelLeaveRequest() is
   * scoped server-side to the caller's own employee_id, so an HR/Admin
   * viewing someone else's request would otherwise see a button that
   * silently does nothing (the update matches zero rows). Reusing one
   * dialog for both contexts instead of building a second "read-only"
   * copy, per the instruction not to duplicate the detail view.
   */
  showCancelAction?: boolean;
}

export function LeaveRequestDetailDialog({
  request,
  onClose,
  employeeName,
  employeeCode,
  showCancelAction = true,
}: LeaveRequestDetailDialogProps) {
  const router = useRouter();
  const [cancelling, setCancelling] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleCancel() {
    setCancelling(true);
    setError(null);
    try {
      const result = await cancelLeaveRequest(request.id);
      if (!result.success) {
        setError(result.error ?? "Gagal membatalkan pengajuan");
        return;
      }
      router.refresh();
      onClose();
    } finally {
      setCancelling(false);
    }
  }

  const reviewerLabel =
    request.status === "approved" ? "Disetujui oleh" : request.status === "rejected" ? "Ditolak oleh" : null;
  const reviewerTimeLabel =
    request.status === "approved" ? "Disetujui pada" : request.status === "rejected" ? "Ditolak pada" : null;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-ink-900/50 sm:items-center sm:px-4">
      <div className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-t-card bg-white p-5 shadow-popover sm:rounded-card">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="font-display text-base font-semibold text-ink-900">Detail Pengajuan Cuti</h3>
          <button onClick={onClose} className="btn-ghost !px-2">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-3 text-sm">
          {employeeName && (
            <DetailRow label="Karyawan" value={employeeCode ? `${employeeName} (${employeeCode})` : employeeName} />
          )}
          <DetailRow label="Jenis Cuti" value={request.leaveTypeName} />
          <DetailRow label="Tanggal Mulai" value={formatDate(request.start_date)} />
          <DetailRow label="Tanggal Selesai" value={formatDate(request.end_date)} />
          <DetailRow label="Jumlah Hari Kerja" value={`${request.total_days} hari`} />
          <DetailRow label="Alasan" value={request.reason} />
          <div className="flex items-start justify-between gap-3 border-t border-surface-border pt-3">
            <span className="text-ink-500">Status</span>
            <StatusBadge status={request.status} />
          </div>
          <DetailRow label="Tanggal Pengajuan" value={formatDateTime(request.created_at)} />

          {reviewerLabel && (
            <>
              <DetailRow label={reviewerLabel} value={request.reviewedByName ?? "—"} />
              <DetailRow
                label={reviewerTimeLabel!}
                value={request.reviewed_at ? formatDateTime(request.reviewed_at) : "—"}
              />
            </>
          )}
          {request.status === "rejected" && (
            <DetailRow label="Alasan Penolakan" value={request.review_notes ?? "—"} />
          )}
          {request.status === "approved" && request.review_notes && (
            <DetailRow label="Catatan" value={request.review_notes} />
          )}

          <div className="flex items-start justify-between gap-3 border-t border-surface-border pt-3">
            <span className="text-ink-500">Lampiran</span>
            <LeaveAttachmentLink requestId={request.id} hasAttachment={!!request.attachment_path} />
          </div>
        </div>

        {error && (
          <div className="mt-4 rounded-lg bg-status-dangerBg px-3.5 py-2.5 text-sm text-status-danger">
            {error}
          </div>
        )}

        {showCancelAction && request.status === "pending" && (
          <div className="mt-5 flex justify-end">
            <button onClick={handleCancel} disabled={cancelling} className="btn-danger">
              {cancelling && <Loader2 className="h-4 w-4 animate-spin" />}
              Batalkan Pengajuan
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-start justify-between gap-3">
      <span className="shrink-0 text-ink-500">{label}</span>
      <span className="text-right text-ink-900">{value}</span>
    </div>
  );
}
