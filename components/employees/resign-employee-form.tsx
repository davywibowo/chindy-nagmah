"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, X } from "lucide-react";
import { resignEmployeeSchema, type ResignEmployeeInput } from "@/lib/validation";
import { resignEmployee } from "@/services/employees";
import { getJakartaDateString } from "@/lib/utils";

interface ResignEmployeeFormProps {
  employeeId: string;
  profileId: string;
  employeeName: string;
  onClose: () => void;
}

export function ResignEmployeeForm({ employeeId, profileId, employeeName, onClose }: ResignEmployeeFormProps) {
  const router = useRouter();
  const [form, setForm] = useState<ResignEmployeeInput>({
    resign_date: getJakartaDateString(),
    reason: "",
  });
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  function update<K extends keyof ResignEmployeeInput>(key: K, value: ResignEmployeeInput[K]) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    const parsed = resignEmployeeSchema.safeParse(form);
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Data tidak valid");
      return;
    }

    setLoading(true);
    try {
      const result = await resignEmployee(employeeId, profileId, parsed.data);
      if (!result.success) {
        setError(result.error ?? "Gagal memproses resign");
        return;
      }
      router.refresh();
      onClose();
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink-900/50 px-4">
      <div className="w-full max-w-sm rounded-card bg-white p-5 shadow-popover">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="font-display text-base font-semibold text-ink-900">Proses Resign</h3>
          <button onClick={onClose} className="btn-ghost !px-2">
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="mb-4 text-sm text-ink-500">
          <span className="font-medium text-ink-900">{employeeName}</span> akan ditandai resign. Riwayat
          absensi, cuti, dan payroll tetap tersimpan — ini bukan penghapusan data. Karyawan tidak akan bisa
          login lagi setelah ini.
        </p>

        {error && (
          <div className="mb-4 rounded-lg bg-status-dangerBg px-3.5 py-2.5 text-sm text-status-danger">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="label">Tanggal Resign</label>
            <input
              type="date"
              className="input"
              value={form.resign_date}
              onChange={(e) => update("resign_date", e.target.value)}
              required
            />
          </div>
          <div>
            <label className="label">Alasan</label>
            <textarea
              className="input min-h-[70px] resize-y"
              value={form.reason}
              onChange={(e) => update("reason", e.target.value)}
              required
            />
          </div>

          <div className="flex justify-end gap-3 pt-1">
            <button type="button" onClick={onClose} className="btn-secondary">
              Batal
            </button>
            <button type="submit" disabled={loading} className="btn-danger">
              {loading && <Loader2 className="h-4 w-4 animate-spin" />}
              Konfirmasi Resign
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
