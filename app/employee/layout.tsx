import { requireRole } from "@/services/session";
import { DashboardShell } from "@/components/layout/dashboard-shell";

export default async function EmployeeLayout({ children }: { children: React.ReactNode }) {
  const session = await requireRole("karyawan");

  return (
    <DashboardShell role="karyawan" fullName={session.fullName} title="Karyawan" year={new Date().getFullYear()}>
      {children}
    </DashboardShell>
  );
}
