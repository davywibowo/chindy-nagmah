"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { resetPasswordSchema } from "@/lib/validation";
import { updatePassword } from "@/services/auth";

export default function ResetPasswordPage() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    const parsed = resetPasswordSchema.safeParse({ password, confirmPassword });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Data tidak valid");
      return;
    }

    setLoading(true);
    try {
      await updatePassword(parsed.data.password);
      setDone(true);
      setTimeout(() => router.push("/login"), 1500);
    } catch {
      setError("Gagal mengatur ulang password. Tautan mungkin sudah kedaluwarsa.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-surface px-4">
      <div className="w-full max-w-sm">
        <div className="card p-6">
          {done ? (
            <p className="text-center text-sm text-status-success">
              Password berhasil diperbarui. Mengalihkan ke halaman login…
            </p>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <h2 className="font-display text-lg font-semibold text-ink-900">Atur ulang password</h2>
                <p className="mt-1 text-sm text-ink-500">Masukkan password baru Anda.</p>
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
                  required
                />
              </div>

              <button type="submit" disabled={loading} className="btn-primary w-full">
                {loading && <Loader2 className="h-4 w-4 animate-spin" />}
                Simpan password baru
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
