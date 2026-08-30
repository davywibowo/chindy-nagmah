import { requireRole } from "@/services/session";
import { DashboardShell } from "@/components/layout/dashboard-shell";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const session = await requireRole("admin");

  return (
    <DashboardShell role="admin" fullName={session.fullName} title="Admin" year={new Date().getFullYear()}>
      {children}
    </DashboardShell>
  );
}
