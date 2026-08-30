import { requireRole } from "@/services/session";
import { DashboardShell } from "@/components/layout/dashboard-shell";

export default async function HrLayout({ children }: { children: React.ReactNode }) {
  const session = await requireRole("hrd");

  return (
    <DashboardShell role="hrd" fullName={session.fullName} title="HRD" year={new Date().getFullYear()}>
      {children}
    </DashboardShell>
  );
}
