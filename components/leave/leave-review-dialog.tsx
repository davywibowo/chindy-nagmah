"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, X, Check, Ban } from "lucide-react";
import { reviewLeaveRequest } from "@/services/leave";
import { formatDate } from "@/lib/utils";
import { LeaveAttachmentLink } from "@/components/leave/leave-attachment-link";
import type { LeaveReviewRow } from "@/services/leave";

export function LeaveReviewDialog({ request, onClose }: { request: LeaveReviewRow; onClose: () => void }) {
  const router = useRouter();
  const [notes, setNotes] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState<"approved" | "rejected" | null>(null);

  async function handleDecision(decision: "approved" | "rejected") {
    setError(null);
    setSubmitting(decision);
    try {
      const result = await reviewLeaveRequest(request.id, { decision, review_notes: notes || undefined });
      if (!result.success) {
        setError(result.error ?? "Gagal memproses pengajuan");
        return;
      }
      router.refresh();
      onClose();
    } finally {
      setSubmitting(null);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink-900/50 px-4">
      <div className="w-full max-w-md rounded-card bg-white p-5 shadow-popover">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="font-display text-base font-semibold text-ink-900">Tinjau Pengajuan Cuti</h3>
          <button onClick={onClose} className="btn-ghost !px-2">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mb-4 space-y-1.5 rounded-lg bg-surface-muted p-3.5 text-sm">
          <p>
            <span className="text-ink-500">Karyawan:</span>{" "}
            <span className="font-medium text-ink-900">{request.employeeName}</span>{" "}
            <span className="font-mono text-xs text-ink-300">({request.employeeCode})</span>
          </p>
          <p>
            <span className="text-ink-500">Jenis Cuti:</span> {request.leaveTypeName}
          </p>
          <p>
            <span className="text-ink-500">Tanggal:</span> {formatDate(request.start_date)} –{" "}
            {formatDate(request.end_date)} ({request.total_days} hari)
          </p>
          <p>
            <span className="text-ink-500">Alasan:</span> {request.reason}
          </p>
          <div className="pt-1">
            <span className="text-ink-500">Lampiran: </span>
            <LeaveAttachmentLink requestId={request.id} hasAttachment={!!request.attachment_path} />
          </div>
        </div>

        {error && (
          <div className="mb-4 rounded-lg bg-status-dangerBg px-3.5 py-2.5 text-sm text-status-danger">
            {error}
          </div>
        )}

        <div className="mb-4">
          <label className="label">Catatan (opsional)</label>
          <textarea
            className="input min-h-[70px] resize-y"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Catatan untuk karyawan…"
          />
        </div>

        <div className="flex justify-end gap-3">
          <button
            onClick={() => handleDecision("rejected")}
            disabled={submitting !== null}
            className="btn-danger"
          >
            {submitting === "rejected" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Ban className="h-4 w-4" />}
            Tolak
          </button>
          <button
            onClick={() => handleDecision("approved")}
            disabled={submitting !== null}
            className="btn-primary"
          >
            {submitting === "approved" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
            Setujui
          </button>
        </div>
      </div>
    </div>
  );
}
