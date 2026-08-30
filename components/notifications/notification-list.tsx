"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Bell, CheckCheck } from "lucide-react";
import { cn } from "@/lib/utils";
import { markNotificationRead, markAllNotificationsRead } from "@/services/notifications";
import type { NotificationRow } from "@/services/notifications";

const TYPE_DOT: Record<string, string> = {
  info: "bg-status-info",
  success: "bg-status-success",
  warning: "bg-status-warning",
  danger: "bg-status-danger",
};

function timeAgo(dateStr: string) {
  const diffMs = Date.now() - new Date(dateStr).getTime();
  const minutes = Math.floor(diffMs / 60000);
  if (minutes < 1) return "Baru saja";
  if (minutes < 60) return `${minutes} menit lalu`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} jam lalu`;
  const days = Math.floor(hours / 24);
  return `${days} hari lalu`;
}

export function NotificationList({ rows, unread }: { rows: NotificationRow[]; unread: number }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [localRows, setLocalRows] = useState(rows);

  function handleRead(id: string) {
    setLocalRows((rs) => rs.map((r) => (r.id === id ? { ...r, is_read: true } : r)));
    startTransition(async () => {
      await markNotificationRead(id);
      router.refresh();
    });
  }

  function handleReadAll() {
    setLocalRows((rs) => rs.map((r) => ({ ...r, is_read: true })));
    startTransition(async () => {
      await markAllNotificationsRead();
      router.refresh();
    });
  }

  return (
    <div className="card overflow-hidden">
      <div className="flex items-center justify-between border-b border-surface-border px-4 py-3">
        <p className="text-sm text-ink-500">{unread} belum dibaca</p>
        {unread > 0 && (
          <button
            onClick={handleReadAll}
            disabled={isPending}
            className="flex items-center gap-1.5 text-xs font-medium text-accent-600 hover:underline"
          >
            <CheckCheck className="h-3.5 w-3.5" />
            Tandai semua dibaca
          </button>
        )}
      </div>

      <div className="divide-y divide-surface-border">
        {localRows.length === 0 && (
          <div className="flex flex-col items-center gap-2 px-4 py-14 text-center text-ink-300">
            <Bell className="h-6 w-6" />
            Belum ada notifikasi.
          </div>
        )}
        {localRows.map((n) => (
          <button
            key={n.id}
            onClick={() => !n.is_read && handleRead(n.id)}
            className={cn(
              "flex w-full items-start gap-3 px-4 py-3.5 text-left transition-colors hover:bg-surface-muted",
              !n.is_read && "bg-brand-50/40"
            )}
          >
            <span className={cn("mt-1.5 h-2 w-2 shrink-0 rounded-full", TYPE_DOT[n.type] ?? "bg-ink-300")} />
            <div className="min-w-0 flex-1">
              <p className={cn("text-sm", n.is_read ? "text-ink-700" : "font-semibold text-ink-900")}>
                {n.title}
              </p>
              <p className="mt-0.5 text-sm text-ink-500">{n.message}</p>
              <p className="mt-1 text-xs text-ink-300">{timeAgo(n.created_at)}</p>
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}
