"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, X } from "lucide-react";
import { updateEmployeeSchema, type UpdateEmployeeInput } from "@/lib/validation";
import { updateEmployee } from "@/services/employees";
import type { EmployeeListRow } from "@/services/employees";

interface Option {
  id: string;
  label: string;
}

interface EditEmployeeFormProps {
  employee: EmployeeListRow;
  departments: Option[];
  positions: Option[];
  onClose: () => void;
}

export function EditEmployeeForm({ employee, departments, positions, onClose }: EditEmployeeFormProps) {
  const router = useRouter();
  const [form, setForm] = useState<UpdateEmployeeInput>({
    full_name: employee.fullName,
    phone: employee.phone ?? "",
    department_id: employee.departmentId,
    position_id: employee.positionId,
    supervisor_id: employee.supervisorId,
    hire_date: employee.hireDate,
  });
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  function update<K extends keyof UpdateEmployeeInput>(key: K, value: UpdateEmployeeInput[K]) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    const parsed = updateEmployeeSchema.safeParse(form);
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Data tidak valid");
      return;
    }

    setLoading(true);
    try {
      const result = await updateEmployee(employee.id, employee.profileId, parsed.data);
      if (!result.success) {
        setError(result.error ?? "Gagal menyimpan perubahan");
        return;
      }
      router.refresh();
      onClose();
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-ink-900/50 sm:items-center sm:px-4">
      <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-t-card bg-white p-5 shadow-popover sm:rounded-card">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="font-display text-base font-semibold text-ink-900">Edit Data Karyawan</h3>
          <button onClick={onClose} className="btn-ghost !px-2">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mb-4 rounded-lg bg-surface-muted px-3.5 py-2.5 text-xs text-ink-500">
          {employee.employeeCode} · {employee.email} — Employee ID dan email tidak dapat diubah dari sini.
        </div>

        {error && (
          <div className="mb-4 rounded-lg bg-status-dangerBg px-3.5 py-2.5 text-sm text-status-danger">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className="label">Nama Lengkap</label>
            <input
              className="input"
              value={form.full_name}
              onChange={(e) => update("full_name", e.target.value)}
              required
            />
          </div>
          <div>
            <label className="label">Nomor HP</label>
            <input className="input" value={form.phone} onChange={(e) => update("phone", e.target.value)} />
          </div>
          <div>
            <label className="label">Tanggal Masuk</label>
            <input
              type="date"
              className="input"
              value={form.hire_date}
              onChange={(e) => update("hire_date", e.target.value)}
              required
            />
          </div>
          <div>
            <label className="label">Departemen</label>
            <select
              className="input"
              value={form.department_id ?? ""}
              onChange={(e) => update("department_id", e.target.value || null)}
            >
              <option value="">Pilih departemen</option>
              {departments.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="label">Jabatan</label>
            <select
              className="input"
              value={form.position_id ?? ""}
              onChange={(e) => update("position_id", e.target.value || null)}
            >
              <option value="">Pilih jabatan</option>
              {positions.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label}
                </option>
              ))}
            </select>
          </div>

          <div className="sm:col-span-2 flex justify-end gap-3 pt-2">
            <button type="button" onClick={onClose} className="btn-secondary">
              Batal
            </button>
            <button type="submit" disabled={loading} className="btn-primary">
              {loading && <Loader2 className="h-4 w-4 animate-spin" />}
              Simpan Perubahan
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
