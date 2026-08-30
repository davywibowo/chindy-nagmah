"use server";

import { createClient, createAdminClient } from "@/lib/supabase/server";
import { getCurrentSession } from "@/services/session";
import { revalidatePath } from "next/cache";

export type NotificationType = "info" | "success" | "warning" | "danger";

interface CreateNotificationInput {
  profileId: string;
  title: string;
  message: string;
  type?: NotificationType;
  link?: string | null;
}

/**
 * Inserts a notification via the service-role client. notifications has no
 * client insert policy by design (see 002_rls_policies.sql) — every
 * notification must be created by trusted server-side code such as this,
 * called from within other server actions (e.g. leave approval).
 */
export async function createNotification(input: CreateNotificationInput) {
  const admin = createAdminClient();
  const { error } = await admin.from("notifications").insert({
    profile_id: input.profileId,
    title: input.title,
    message: input.message,
    type: input.type ?? "info",
    link: input.link ?? null,
  });
  if (error) {
    console.error("Failed to create notification:", error.message);
  }
}

/** Notify every active Admin/HRD user — used for events HR needs to act on. */
export async function notifyHrAndAdmin(title: string, message: string, link?: string) {
  const admin = createAdminClient();
  const { data: staff } = await admin
    .from("profiles")
    .select("id")
    .in("role", ["admin", "hrd"])
    .eq("is_active", true);

  await Promise.all(
    (staff ?? []).map((p) => createNotification({ profileId: p.id, title, message, link }))
  );
}

export interface NotificationRow {
  id: string;
  title: string;
  message: string;
  type: string;
  link: string | null;
  is_read: boolean;
  created_at: string;
}

export async function getMyNotifications(
  page = 1,
  pageSize = 20
): Promise<{ rows: NotificationRow[]; total: number; unread: number }> {
  const session = await getCurrentSession();
  const supabase = createClient();
  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;

  const [{ data, count }, { count: unread }] = await Promise.all([
    supabase
      .from("notifications")
      .select("*", { count: "exact" })
      .eq("profile_id", session.userId)
      .order("created_at", { ascending: false })
      .range(from, to),
    supabase
      .from("notifications")
      .select("*", { count: "exact", head: true })
      .eq("profile_id", session.userId)
      .eq("is_read", false),
  ]);

  return { rows: data ?? [], total: count ?? 0, unread: unread ?? 0 };
}

export async function markNotificationRead(id: string) {
  const session = await getCurrentSession();
  const supabase = createClient();
  await supabase.from("notifications").update({ is_read: true }).eq("id", id);

  const paths: Record<typeof session.role, string> = {
    admin: "/admin/notifications",
    hrd: "/hr/notifications",
    karyawan: "/employee/notifications",
  };
  revalidatePath(paths[session.role]);
}

export async function markAllNotificationsRead() {
  const session = await getCurrentSession();
  const supabase = createClient();
  await supabase
    .from("notifications")
    .update({ is_read: true })
    .eq("profile_id", session.userId)
    .eq("is_read", false);

  const paths: Record<typeof session.role, string> = {
    admin: "/admin/notifications",
    hrd: "/hr/notifications",
    karyawan: "/employee/notifications",
  };
  revalidatePath(paths[session.role]);
}
