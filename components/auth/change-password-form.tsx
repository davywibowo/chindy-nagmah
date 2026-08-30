"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { changePasswordSchema } from "@/lib/validation";
import { completeFirstPasswordChange } from "@/services/change-password";

export function ChangePasswordForm() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    const parsed = changePasswordSchema.safeParse({ password, confirmPassword });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Data tidak valid");
      return;
    }

    setLoading(true);
    try {
      const result = await completeFirstPasswordChange(parsed.data);
      if (!result.success) {
        setError(result.error ?? "Gagal mengganti password.");
        return;
      }
      router.push("/");
      router.refresh();
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="card space-y-4 p-6">
      <div>
        <h2 className="font-display text-lg font-semibold text-ink-900">Ganti Password</h2>
        <p className="mt-1 text-sm text-ink-500">
          Password sementara Anda harus diganti sebelum melanjutkan.
        </p>
      </div>

      {error && (
        <div className="rounded-lg bg-status-dangerBg px-3.5 py-2.5 text-sm text-status-danger">
          {error}
        </div>
      )}

      <div>
        <label className="label" htmlFor="password">
          Password baru
        </label>
        <input
          id="password"
          type="password"
          className="input"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          autoComplete="new-password"
          required
        />
      </div>

      <div>
        <label className="label" htmlFor="confirmPassword">
          Konfirmasi password
        </label>
        <input
          id="confirmPassword"
          type="password"
          className="input"
          value={confirmPassword}
          onChange={(e) => setConfirmPassword(e.target.value)}
          autoComplete="new-password"
          required
        />
      </div>

      <button type="submit" disabled={loading} className="btn-primary w-full">
        {loading && <Loader2 className="h-4 w-4 animate-spin" />}
        Ganti Password
      </button>
    </form>
  );
}
