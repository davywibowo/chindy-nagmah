"use client";

import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Loader2 } from "lucide-react";
import Link from "next/link";
import { loginSchema, isEmailIdentifier } from "@/lib/validation";
import { signInWithPassword } from "@/services/auth";
import { signInWithEmployeeId } from "@/services/employee-login";

export function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    const parsed = loginSchema.safeParse({ identifier, password });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Data tidak valid");
      return;
    }

    setLoading(true);
    try {
      // "@" in the field means Admin/HRD logging in with email — unchanged,
      // still a plain browser-side signInWithPassword. Anything else is
      // treated as an Employee ID, resolved to an email server-side (see
      // services/employee-login.ts) so the email itself never reaches
      // this client code.
      if (isEmailIdentifier(parsed.data.identifier)) {
        await signInWithPassword(parsed.data.identifier, parsed.data.password);
      } else {
        const result = await signInWithEmployeeId(parsed.data.identifier, parsed.data.password);
        if (!result.success) {
          setError(result.error ?? "ID Karyawan atau password salah.");
          return;
        }
      }
      const redirectTo = searchParams.get("redirectTo") ?? "/";
      router.push(redirectTo);
      router.refresh();
    } catch {
      setError("Email/ID Karyawan atau password salah.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="card space-y-4 p-6">
      {error && (
        <div className="rounded-lg bg-status-dangerBg px-3.5 py-2.5 text-sm text-status-danger">
          {error}
        </div>
      )}

      <div>
        <label className="label" htmlFor="identifier">
          Email atau ID Karyawan
        </label>
        <input
          id="identifier"
          type="text"
          className="input"
          placeholder="nama@fajarbenua.co.id atau FB00123"
          value={identifier}
          onChange={(e) => setIdentifier(e.target.value)}
          autoComplete="username"
          required
        />
      </div>

      <div>
        <div className="flex items-center justify-between">
          <label className="label" htmlFor="password">
            Password
          </label>
          <Link href="/forgot-password" className="text-xs font-medium text-accent-600 hover:underline">
            Lupa password?
          </Link>
        </div>
        <input
          id="password"
          type="password"
          className="input"
          placeholder="••••••••"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          autoComplete="current-password"
          required
        />
      </div>

      <button type="submit" disabled={loading} className="btn-primary w-full">
        {loading && <Loader2 className="h-4 w-4 animate-spin" />}
        Masuk
      </button>
    </form>
  );
}
