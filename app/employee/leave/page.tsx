import { getCurrentSession } from "@/services/session";
import { getLeaveTypes, getEmployeeLeaveBalances, getEmployeeLeaveRequests } from "@/services/leave";
import { LeaveBalanceCards } from "@/components/leave/leave-balance-cards";
import { LeaveRequestSection } from "@/components/leave/leave-request-section";
import { LeaveRequestList } from "@/components/leave/leave-request-list";

export default async function EmployeeLeavePage({
  searchParams,
}: {
  searchParams: { page?: string };
}) {
  const session = await getCurrentSession();
  const page = Number(searchParams.page ?? "1") || 1;

  if (!session.employeeId) {
    return (
      <div className="card p-6 text-sm text-ink-500">
        Data karyawan Anda belum lengkap. Hubungi HRD untuk melengkapi profil.
      </div>
    );
  }

  const [leaveTypes, balances, requests] = await Promise.all([
    getLeaveTypes(),
    getEmployeeLeaveBalances(session.employeeId),
    getEmployeeLeaveRequests(session.employeeId, page),
  ]);

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-xl font-semibold text-ink-900">Cuti</h2>
        <p className="text-sm text-ink-500">Saldo cuti, pengajuan, dan riwayat cuti Anda.</p>
      </div>

      <LeaveBalanceCards balances={balances} />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_2fr]">
        <LeaveRequestSection leaveTypes={leaveTypes} userId={session.userId} />

        <div>
          <h3 className="mb-3 font-display text-base font-semibold text-ink-900">Riwayat Pengajuan</h3>
          <LeaveRequestList rows={requests.rows} />
        </div>
      </div>
    </div>
  );
}
