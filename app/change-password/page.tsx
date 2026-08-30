import { Building2 } from "lucide-react";
import { ChangePasswordForm } from "@/components/auth/change-password-form";

export default function ChangePasswordPage() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-surface px-4">
      <div className="w-full max-w-sm">
        <div className="mb-8 flex flex-col items-center text-center">
          <div className="mb-3 rounded-xl bg-brand-900 p-3">
            <Building2 className="h-6 w-6 text-white" />
          </div>
          <h1 className="font-display text-xl font-semibold text-ink-900">HRIS Fajar Benua</h1>
        </div>

        <ChangePasswordForm />
      </div>
    </div>
  );
}
