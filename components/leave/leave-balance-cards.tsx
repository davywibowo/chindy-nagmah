import { Palmtree } from "lucide-react";
import type { LeaveBalance } from "@/services/leave";

export function LeaveBalanceCards({ balances }: { balances: LeaveBalance[] }) {
  if (balances.length === 0) {
    return (
      <div className="card p-5 text-sm text-ink-500">
        Saldo cuti Anda belum tersedia untuk tahun ini. Hubungi HRD.
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {balances.map((b) => (
        <div key={b.leaveTypeId} className="card p-5">
          <div className="flex items-center gap-2 text-ink-500">
            <Palmtree className="h-4 w-4" />
            <span className="text-sm">{b.leaveTypeName}</span>
          </div>
          <p className="mt-1.5 font-display text-2xl font-semibold text-ink-900">
            {b.remainingDays} <span className="text-sm font-normal text-ink-500">/ {b.totalDays} hari</span>
          </p>
          <p className="mt-1 text-xs text-ink-300">{b.usedDays} hari terpakai</p>
        </div>
      ))}
    </div>
  );
}
