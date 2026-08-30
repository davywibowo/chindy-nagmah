import { Users, CalendarCheck, Clock, UserX, Palmtree, FileClock } from "lucide-react";
import { StatCard } from "@/components/ui/stat-card";
import { NotificationSummaryCard } from "@/components/notifications/notification-summary-card";
import { getHrDashboardStats } from "@/services/dashboard";
import { getMyNotifications } from "@/services/notifications";

export default async function HrDashboardPage() {
  const [stats, notifications] = await Promise.all([
    getHrDashboardStats(),
    getMyNotifications(1, 1),
  ]);

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-xl font-semibold text-ink-900">Ringkasan HR Hari Ini</h2>
        <p className="text-sm text-ink-500">Status kehadiran dan pengajuan yang perlu ditindaklanjuti.</p>
      </div>

      <NotificationSummaryCard initialUnread={notifications.unread} href="/hr/notifications" />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <StatCard label="Total Karyawan Aktif" value={stats.totalEmployees} icon={Users} />
        <StatCard label="Hadir Hari Ini" value={stats.presentToday} icon={CalendarCheck} tone="success" />
        <StatCard label="Terlambat Hari Ini" value={stats.lateToday} icon={Clock} tone="warning" />
        <StatCard label="Tidak Hadir" value={stats.absentToday} icon={UserX} tone="danger" />
        <StatCard label="Sedang Cuti" value={stats.onLeaveToday} icon={Palmtree} tone="info" />
        <StatCard
          label="Pengajuan Cuti Pending"
          value={stats.pendingLeaveRequests}
          icon={FileClock}
          tone="warning"
        />
      </div>

      <div className="card p-5">
        <h3 className="font-display text-base font-semibold text-ink-900">Payroll Periode Terbaru</h3>
        <p className="mt-1 text-sm text-ink-500">
          Modul Payroll akan aktif pada Phase 4 pengembangan.
        </p>
      </div>
    </div>
  );
}
