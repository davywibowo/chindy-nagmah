import { Users, UserCog, ShieldCheck, UserCheck, UserX } from "lucide-react";
import { StatCard } from "@/components/ui/stat-card";
import { NotificationSummaryCard } from "@/components/notifications/notification-summary-card";
import { getAdminDashboardStats } from "@/services/dashboard";
import { getMyNotifications } from "@/services/notifications";

export default async function AdminDashboardPage() {
  const [stats, notifications] = await Promise.all([
    getAdminDashboardStats(),
    getMyNotifications(1, 1),
  ]);

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-xl font-semibold text-ink-900">Ringkasan Sistem</h2>
        <p className="text-sm text-ink-500">Gambaran umum pengguna dan status karyawan.</p>
      </div>

      <NotificationSummaryCard initialUnread={notifications.unread} href="/admin/notifications" />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <StatCard label="Total Karyawan" value={stats.totalEmployees} icon={Users} />
        <StatCard label="Total HRD" value={stats.totalHrd} icon={UserCog} tone="info" />
        <StatCard label="Total Admin" value={stats.totalAdmin} icon={ShieldCheck} tone="default" />
        <StatCard label="Karyawan Aktif" value={stats.activeEmployees} icon={UserCheck} tone="success" />
        <StatCard label="Karyawan Nonaktif" value={stats.inactiveEmployees} icon={UserX} tone="warning" />
      </div>

      <div className="card p-5">
        <h3 className="font-display text-base font-semibold text-ink-900">Aktivitas Terbaru</h3>
        <p className="mt-1 text-sm text-ink-500">
          Aktivitas sistem akan tampil di sini setelah modul Audit Log terhubung penuh (Phase 5).
        </p>
      </div>
    </div>
  );
}
