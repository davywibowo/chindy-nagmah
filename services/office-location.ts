"use server";

import { createClient } from "@/lib/supabase/server";
import { requireRole } from "@/services/session";
import { officeLocationSchema, type OfficeLocationInput } from "@/lib/validation";
import { writeAuditLog } from "@/services/audit";
import { revalidatePath } from "next/cache";

export interface OfficeLocation {
  id: string;
  name: string;
  latitude: number;
  longitude: number;
  radius_meters: number;
  is_active: boolean;
}

/**
 * Any authenticated user may read the active office location (RLS:
 * authenticated read-all). Ordered by `updated_at desc` so that even if
 * more than one row is ever flagged active, the most recently changed one
 * wins — the DB-level unique partial index added in
 * 005_office_location_singleton.sql is the real guarantee, this ordering
 * is a defensive tiebreaker on top of it.
 */
export async function getActiveOfficeLocation(): Promise<OfficeLocation | null> {
  const supabase = createClient();
  const { data } = await supabase
    .from("office_locations")
    .select("id, name, latitude, longitude, radius_meters, is_active")
    .eq("is_active", true)
    .order("updated_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  return data ?? null;
}

interface ActionResult {
  success: boolean;
  error?: string;
}

/**
 * Admin-only: create or update the single primary office location used for
 * attendance radius checks.
 *
 * Deliberately does NOT take a client-supplied office location id. Earlier
 * this trusted an id passed in from a prop that could be stale (e.g. from
 * a cached page render), which meant an update could be misrouted into an
 * INSERT — leaving two "active" rows and making `getActiveOfficeLocation()`
 * resolve to whichever one happened to sort first, independent of which one
 * the Admin had just edited. Resolving the current active row fresh, inside
 * this action, removes that whole class of bug; the DB-level unique index
 * (005_office_location_singleton.sql) is the second line of defense.
 */
export async function upsertOfficeLocation(input: OfficeLocationInput): Promise<ActionResult> {
  const session = await requireRole("admin");

  const parsed = officeLocationSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message ?? "Data tidak valid" };
  }

  const supabase = createClient();

  const { data: current, error: lookupError } = await supabase
    .from("office_locations")
    .select("id")
    .eq("is_active", true)
    .order("updated_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (lookupError) {
    return { success: false, error: lookupError.message };
  }

  if (current) {
    const { error } = await supabase
      .from("office_locations")
      .update({ ...parsed.data, is_active: true })
      .eq("id", current.id);
    if (error) return { success: false, error: error.message };
  } else {
    const { error } = await supabase
      .from("office_locations")
      .insert({ ...parsed.data, is_active: true });
    if (error) return { success: false, error: error.message };
  }

  await writeAuditLog({
    userId: session.userId,
    action: "admin.update_office_location",
    targetType: "office_location",
    targetId: current?.id ?? null,
    metadata: { ...parsed.data },
  });

  // Revalidate every page that reads the office location, not just the
  // settings page itself — this was the second bug behind "Admin updates
  // it but the Employee still sees the old one": only /admin/settings was
  // ever being revalidated.
  revalidatePath("/admin/settings");
  revalidatePath("/employee/attendance");
  revalidatePath("/employee/dashboard");
  revalidatePath("/hr/attendance");
  revalidatePath("/admin/attendance");

  return { success: true };
}
