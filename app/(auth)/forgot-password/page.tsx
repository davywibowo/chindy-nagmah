"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, Loader2, MailCheck } from "lucide-react";
import { forgotPasswordSchema } from "@/lib/validation";
import { requestPasswordReset } from "@/services/auth";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    const parsed = forgotPasswordSchema.safeParse({ email });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Data tidak valid");
      return;
    }

    setLoading(true);
    try {
      await requestPasswordReset(parsed.data.email);
      setSent(true);
    } catch {
      // Don't reveal whether the email exists — show the same success state.
      setSent(true);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-surface px-4">
      <div className="w-full max-w-sm">
        <Link href="/login" className="mb-6 flex items-center gap-1.5 text-sm text-ink-500 hover:text-ink-900">
          <ArrowLeft className="h-4 w-4" /> Kembali ke login
        </Link>

        <div className="card p-6">
          {sent ? (
            <div className="flex flex-col items-center py-4 text-center">
              <MailCheck className="mb-3 h-8 w-8 text-accent-500" />
              <h2 className="font-display text-lg font-semibold text-ink-900">Periksa email Anda</h2>
              <p className="mt-1.5 text-sm text-ink-500">
                Jika email terdaftar, kami telah mengirimkan tautan untuk mengatur ulang password.
              </p>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <h2 className="font-display text-lg font-semibold text-ink-900">Lupa password</h2>
                <p className="mt-1 text-sm text-ink-500">
                  Masukkan email Anda, kami akan mengirimkan tautan reset password.
                </p>
              </div>

              {error && (
                <div className="rounded-lg bg-status-dangerBg px-3.5 py-2.5 text-sm text-status-danger">
                  {error}
                </div>
              )}

              <div>
                <label className="label" htmlFor="email">
                  Email
                </label>
                <input
                  id="email"
                  type="email"
                  className="input"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </div>

              <button type="submit" disabled={loading} className="btn-primary w-full">
                {loading && <Loader2 className="h-4 w-4 animate-spin" />}
                Kirim tautan reset
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
