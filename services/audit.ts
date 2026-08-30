import { createAdminClient } from "@/lib/supabase/server";
import type { Json } from "@/types/database";

interface AuditLogEntry {
  userId: string | null;
  action: string;
  targetType: string;
  targetId?: string | null;
  metadata?: Record<string, Json>;
  ipAddress?: string | null;
}

/**
 * Writes an audit_logs row via the service-role client. Regular clients
 * have no insert policy on audit_logs by design (see 002_rls_policies.sql),
 * so every audit entry must go through this server-only helper.
 */
export async function writeAuditLog(entry: AuditLogEntry) {
  const admin = createAdminClient();
  const { error } = await admin.from("audit_logs").insert({
    user_id: entry.userId,
    action: entry.action,
    target_type: entry.targetType,
    target_id: entry.targetId ?? null,
    metadata: entry.metadata ?? {},
    ip_address: entry.ipAddress ?? null,
  });
  if (error) {
    // Audit logging must never crash the primary user flow.
    console.error("Failed to write audit log:", error.message);
  }
}
