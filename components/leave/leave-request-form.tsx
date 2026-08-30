"use client";

import { useState } from "react";
import { Loader2, Paperclip, X } from "lucide-react";
import { leaveRequestSchema, type LeaveRequestInput } from "@/lib/validation";
import { createLeaveRequest } from "@/services/leave";
import { createClient } from "@/lib/supabase/client";
import type { LeaveType } from "@/services/leave";

const MAX_FILE_SIZE_MB = 2;
const ALLOWED_TYPES = ["application/pdf", "image/jpeg", "image/png"];

interface LeaveRequestFormProps {
  leaveTypes: LeaveType[];
  userId: string;
  onSuccess?: () => void;
}

export function LeaveRequestForm({ leaveTypes, userId, onSuccess }: LeaveRequestFormProps) {
  const [form, setForm] = useState<LeaveRequestInput>({
    leave_type_id: leaveTypes[0]?.id ?? "",
    start_date: "",
    end_date: "",
    reason: "",
    attachment_path: null,
  });
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);

  function update<K extends keyof LeaveRequestInput>(key: K, value: LeaveRequestInput[K]) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const selected = e.target.files?.[0];
    if (!selected) return;
    if (!ALLOWED_TYPES.includes(selected.type)) {
      setError("Format file harus PDF, JPG, atau PNG.");
      return;
    }
    if (selected.size > MAX_FILE_SIZE_MB * 1024 * 1024) {
      setError(`Ukuran file maksimal ${MAX_FILE_SIZE_MB}MB.`);
      return;
    }
    setError(null);
    setFile(selected);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(false);

    let attachmentPath: string | null = null;

    if (file) {
      setUploading(true);
      try {
        const supabase = createClient();
        const path = `${userId}/${Date.now()}-${file.name}`;
        const { error: uploadError } = await supabase.storage
          .from("leave-attachments")
          .upload(path, file, { upsert: false });
        if (uploadError) {
          setError(`Gagal mengunggah lampiran: ${uploadError.message}`);
          setUploading(false);
          return;
        }
        attachmentPath = path;
      } finally {
        setUploading(false);
      }
    }

    const payload = { ...form, attachment_path: attachmentPath };
    const parsed = leaveRequestSchema.safeParse(payload);
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Data tidak valid");
      return;
    }

    setLoading(true);
    try {
      const result = await createLeaveRequest(parsed.data);
      if (!result.success) {
        setError(result.error ?? "Gagal mengajukan cuti");
        return;
      }
      setSuccess(true);
      setForm({ leave_type_id: leaveTypes[0]?.id ?? "", start_date: "", end_date: "", reason: "", attachment_path: null });
      setFile(null);
      onSuccess?.();
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="card space-y-4 p-5">
      <h3 className="font-display text-base font-semibold text-ink-900">Ajukan Cuti</h3>

      {success && (
        <div className="rounded-lg bg-status-successBg px-3.5 py-2.5 text-sm text-status-success">
          Pengajuan cuti berhasil dikirim dan menunggu persetujuan HRD.
        </div>
      )}
      {error && (
        <div className="rounded-lg bg-status-dangerBg px-3.5 py-2.5 text-sm text-status-danger">{error}</div>
      )}

      <div>
        <label className="label">Jenis Cuti</label>
        <select
          className="input"
          value={form.leave_type_id}
          onChange={(e) => update("leave_type_id", e.target.value)}
          required
        >
          {leaveTypes.map((t) => (
            <option key={t.id} value={t.id}>
              {t.name}
            </option>
          ))}
        </select>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label className="label">Tanggal Mulai</label>
          <input
            type="date"
            className="input"
            value={form.start_date}
            onChange={(e) => update("start_date", e.target.value)}
            required
          />
        </div>
        <div>
          <label className="label">Tanggal Selesai</label>
          <input
            type="date"
            className="input"
            value={form.end_date}
            onChange={(e) => update("end_date", e.target.value)}
            required
          />
        </div>
      </div>

      <div>
        <label className="label">Alasan</label>
        <textarea
          className="input min-h-[80px] resize-y"
          value={form.reason}
          onChange={(e) => update("reason", e.target.value)}
          required
        />
      </div>

      <div>
        <label className="label">
          Lampiran <span className="font-normal text-ink-300">(opsional)</span>
        </label>
        {!file ? (
          <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-dashed border-surface-border px-3.5 py-2.5 text-sm text-ink-500 hover:bg-surface-muted">
            <Paperclip className="h-4 w-4" />
            Pilih file (PDF/JPG/PNG, maks {MAX_FILE_SIZE_MB}MB)
            <input type="file" accept=".pdf,.jpg,.jpeg,.png" className="hidden" onChange={handleFileChange} />
          </label>
        ) : (
          <div className="flex items-center justify-between rounded-lg border border-surface-border px-3.5 py-2.5 text-sm">
            <span className="truncate text-ink-700">{file.name}</span>
            <button type="button" onClick={() => setFile(null)} className="text-ink-300 hover:text-status-danger">
              <X className="h-4 w-4" />
            </button>
          </div>
        )}
      </div>

      <div className="flex justify-end">
        <button type="submit" disabled={loading || uploading} className="btn-primary">
          {(loading || uploading) && <Loader2 className="h-4 w-4 animate-spin" />}
          {uploading ? "Mengunggah…" : "Kirim Pengajuan"}
        </button>
      </div>
    </form>
  );
}
