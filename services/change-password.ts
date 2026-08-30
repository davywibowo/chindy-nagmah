"use server";

import { createClient } from "@/lib/supabase/server";
import { getCurrentSession } from "@/services/session";
import { changePasswordSchema, type ChangePasswordInput } from "@/lib/validation";
import { writeAuditLog } from "@/services/audit";

interface ActionResult {
  success: boolean;
  error?: string;
}

export async function completeFirstPasswordChange(input: ChangePasswordInput): Promise<ActionResult> {
  const session = await getCurrentSession();

  const parsed = changePasswordSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message ?? "Data tidak valid" };
  }

  const supabase = createClient();

  const { error: updateAuthError } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (updateAuthError) {
    return { success: false, error: updateAuthError.message };
  }

  const { error: updateProfileError } = await supabase
    .from("profiles")
    .update({ must_change_password: false })
    .eq("id", session.userId);

  if (updateProfileError) {
    return { success: false, error: updateProfileError.message };
  }

  await writeAuditLog({
    userId: session.userId,
    action: "employee.first_login_password_change",
    targetType: "profile",
    targetId: session.userId,
    metadata: {},
  });

  return { success: true };
}
