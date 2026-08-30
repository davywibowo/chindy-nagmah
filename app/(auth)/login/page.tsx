import { Suspense } from "react";
import { Building2 } from "lucide-react";
import { LoginForm } from "@/components/auth/login-form";

export default function LoginPage() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-surface px-4">
      <div className="w-full max-w-sm">
        <div className="mb-8 flex flex-col items-center text-center">
          <div className="mb-3 rounded-xl bg-brand-900 p-3">
            <Building2 className="h-6 w-6 text-white" />
          </div>
          <h1 className="font-display text-xl font-semibold text-ink-900">HRIS Fajar Benua</h1>
          <p className="mt-1 text-sm text-ink-500">Masuk ke akun Anda</p>
        </div>

        <Suspense fallback={<div className="card p-6 text-sm text-ink-300">Memuat…</div>}>
          <LoginForm />
        </Suspense>

        <p className="mt-6 text-center text-xs text-ink-300">
          Akun disediakan oleh perusahaan. Hubungi Admin/HRD jika belum memiliki akun.
        </p>
      </div>
    </div>
  );
}
