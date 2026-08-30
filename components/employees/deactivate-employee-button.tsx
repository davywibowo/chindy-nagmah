"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { deactivateEmployee } from "@/services/employees";

export function DeactivateEmployeeButton({
  employeeId,
  profileId,
  employeeName,
}: {
  employeeId: string;
  profileId: string;
  employeeName: string;
}) {
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleConfirm() {
    setLoading(true);
    setError(null);
    try {
      const result = await deactivateEmployee(employeeId, profileId);
      if (!result.success) {
        setError(result.error ?? "Gagal menonaktifkan karyawan");
        return;
      }
      router.refresh();
      setConfirming(false);
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <button onClick={() => setConfirming(true)} className="text-xs font-medium text-status-danger hover:underline">
        Nonaktifkan
      </button>
      {confirming && (
        <ConfirmDialog
          title="Nonaktifkan Karyawan?"
          message={`${employeeName} tidak akan bisa login lagi. Riwayat absensi, cuti, dan payroll tetap tersimpan — ini bukan penghapusan data.${
            error ? `\n\n${error}` : ""
          }`}
          confirmLabel="Nonaktifkan"
          danger
          loading={loading}
          onConfirm={handleConfirm}
          onCancel={() => setConfirming(false)}
        />
      )}
    </>
  );
}
