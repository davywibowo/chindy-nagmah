"use client";

import Link from "next/link";
import { Bell } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { getMyNotifications } from "@/services/notifications";
import { CardSkeleton } from "@/components/ui/skeleton";

interface NotificationSummaryCardProps {
  href: string;
  /** SSR-fetched value, seeds the query cache so there's no loading flash
   * on first paint — the client only takes over (and starts polling) from
   * there. */
  initialUnread: number;
}

// Notifications aren't second-by-second urgent (leave approvals, import
// results, ...), so 30s balances "feels live" against not hammering the
// server — nowhere near the "every few hundred ms" the requirements
// explicitly warn against. refetchIntervalInBackground stays off (the
// default) so a backgrounded tab doesn't keep polling for nothing.
const POLL_INTERVAL_MS = 30_000;

export function NotificationSummaryCard({ href, initialUnread }: NotificationSummaryCardProps) {
  const { data: unread, isPending, error } = useQuery({
    queryKey: ["notifications", "unread-count"],
    queryFn: async () => {
      const result = await getMyNotifications(1, 1);
      return result.unread;
    },
    initialData: initialUnread,
    refetchInterval: POLL_INTERVAL_MS,
  });

  // isPending only fires on a genuine first load with nothing to show yet
  // (won't happen here since initialData is always provided, but this is
  // what makes the pattern safe if a future caller omits it). A background
  // refetch (isFetching without isPending) never reaches this branch, so
  // the number visible right now never gets replaced by a skeleton.
  if (isPending) {
    return <CardSkeleton lines={1} />;
  }

  if (error) {
    return (
      <div className="card p-5 text-sm text-status-danger">Gagal memuat notifikasi. Coba muat ulang halaman.</div>
    );
  }

  return (
    <div className="card flex items-center justify-between p-5">
      <div className="flex items-center gap-3">
        <div className="rounded-lg bg-status-warningBg p-2.5 text-status-warning">
          <Bell className="h-5 w-5" strokeWidth={2} />
        </div>
        <div>
          <p className="font-display text-lg font-semibold text-ink-900">{unread} notifikasi belum dibaca</p>
          <p className="text-sm text-ink-500">
            {unread === 0 ? "Semua notifikasi sudah dibaca." : "Ada notifikasi yang perlu ditinjau."}
          </p>
        </div>
      </div>
      <Link href={href} className="btn-secondary whitespace-nowrap">
        Lihat Notifikasi
      </Link>
    </div>
  );
}
