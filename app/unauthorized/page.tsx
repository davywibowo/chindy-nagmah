import Link from "next/link";
import { ShieldAlert } from "lucide-react";

export default function UnauthorizedPage() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-surface px-4 text-center">
      <div className="mb-4 rounded-full bg-status-dangerBg p-4">
        <ShieldAlert className="h-8 w-8 text-status-danger" />
      </div>
      <h1 className="font-display text-xl font-semibold text-ink-900">Akses ditolak</h1>
      <p className="mt-2 max-w-sm text-sm text-ink-500">
        Anda tidak memiliki izin untuk mengakses halaman ini, atau akun Anda telah dinonaktifkan.
        Hubungi Admin jika Anda merasa ini adalah kesalahan.
      </p>
      <Link href="/login" className="btn-primary mt-6">
        Kembali ke login
      </Link>
    </div>
  );
}
