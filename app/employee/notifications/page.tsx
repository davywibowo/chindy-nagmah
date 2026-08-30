import { getMyNotifications } from "@/services/notifications";
import { NotificationList } from "@/components/notifications/notification-list";

export default async function EmployeeNotificationsPage({
  searchParams,
}: {
  searchParams: { page?: string };
}) {
  const page = Number(searchParams.page ?? "1") || 1;
  const { rows, unread } = await getMyNotifications(page);

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-xl font-semibold text-ink-900">Notifikasi</h2>
        <p className="text-sm text-ink-500">Pemberitahuan terkait aktivitas Anda.</p>
      </div>

      <NotificationList rows={rows} unread={unread} />
    </div>
  );
}
