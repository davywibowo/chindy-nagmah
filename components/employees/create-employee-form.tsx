"use client";

import { useState } from "react";
import { Loader2, UserPlus, X } from "lucide-react";
import { createEmployeeAccountSchema, type CreateEmployeeAccountInput } from "@/lib/validation";
import { createEmployeeAccount } from "@/services/employees";

interface Option {
  id: string;
  label: string;
}

interface CreateEmployeeFormProps {
  departments: Option[];
  positions: Option[];
  /** HRD must never be able to grant Admin access — hides the option in
   * the dropdown; createEmployeeAccount() also rejects it server-side
   * regardless, so this is a UX nicety, not the actual enforcement. */
  canCreateAdmin?: boolean;
}

const emptyForm: CreateEmployeeAccountInput = {
  full_name: "",
  email: "",
  role: "karyawan",
  employee_code: "",
  phone: "",
  department_id: null,
  position_id: null,
  supervisor_id: null,
  // Left blank rather than pre-filled with today's date: this form only
  // ever renders after a client-side click (see `!open` guard below), so
  // it carries no hydration risk — but a `new Date()` computed once at
  // module-load time would still go stale if the tab stayed open past
  // midnight. Requiring an explicit pick avoids that too.
  hire_date: "",
};

export function CreateEmployeeForm({ departments, positions, canCreateAdmin = true }: CreateEmployeeFormProps) {
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState<CreateEmployeeAccountInput>(emptyForm);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);

  function update<K extends keyof CreateEmployeeAccountInput>(key: K, value: CreateEmployeeAccountInput[K]) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(false);

    const parsed = createEmployeeAccountSchema.safeParse(form);
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Data tidak valid");
      return;
    }

    setLoading(true);
    try {
      const result = await createEmployeeAccount(parsed.data);
      if (!result.success) {
        setError(result.error ?? "Gagal membuat akun karyawan");
        return;
      }
      setSuccess(true);
      setForm(emptyForm);
    } catch {
      setError("Terjadi kesalahan. Silakan coba lagi.");
    } finally {
      setLoading(false);
    }
  }

  if (!open) {
    return (
      <button onClick={() => setOpen(true)} className="btn-primary">
        <UserPlus className="h-4 w-4" /> Tambah Karyawan
      </button>
    );
  }

  return (
    <div className="card p-5">
      <div className="mb-4 flex items-center justify-between">
        <h3 className="font-display text-base font-semibold text-ink-900">Buat Akun Karyawan Baru</h3>
        <button onClick={() => setOpen(false)} className="btn-ghost !px-2">
          <X className="h-4 w-4" />
        </button>
      </div>

      {success && (
        <div className="mb-4 rounded-lg bg-status-successBg px-3.5 py-2.5 text-sm text-status-success">
          Akun berhasil dibuat. Email atur-password telah dikirim ke karyawan.
        </div>
      )}
      {error && (
        <div className="mb-4 rounded-lg bg-status-dangerBg px-3.5 py-2.5 text-sm text-status-danger">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label className="label">Nama Lengkap</label>
          <input
            className="input"
            value={form.full_name}
            onChange={(e) => update("full_name", e.target.value)}
            required
          />
        </div>
        <div>
          <label className="label">Email</label>
          <input
            type="email"
            className="input"
            value={form.email}
            onChange={(e) => update("email", e.target.value)}
            required
          />
        </div>
        <div>
          <label className="label">Employee ID / NIK</label>
          <input
            className="input"
            value={form.employee_code}
            onChange={(e) => update("employee_code", e.target.value)}
            required
          />
        </div>
        <div>
          <label className="label">Nomor HP</label>
          <input
            className="input"
            value={form.phone}
            onChange={(e) => update("phone", e.target.value)}
          />
        </div>
        <div>
          <label className="label">Role</label>
          <select
            className="input"
            value={form.role}
            onChange={(e) => update("role", e.target.value as CreateEmployeeAccountInput["role"])}
          >
            <option value="karyawan">Karyawan</option>
            <option value="hrd">HRD</option>
            {canCreateAdmin && <option value="admin">Admin</option>}
          </select>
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
          <button type="button" onClick={() => setOpen(false)} className="btn-secondary">
            Batal
          </button>
          <button type="submit" disabled={loading} className="btn-primary">
            {loading && <Loader2 className="h-4 w-4 animate-spin" />}
            Buat Akun
          </button>
        </div>
      </form>
    </div>
  );
}
