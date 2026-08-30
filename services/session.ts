import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import type { AppRole } from "@/types";

export interface CurrentSession {
  userId: string;
  email: string;
  fullName: string;
  role: AppRole;
  avatarUrl: string | null;
  employeeId: string | null;
}

/**
 * Loads the current authenticated user's profile (and employee id, if any)
 * for use in Server Components. Redirects to /login when unauthenticated —
 * middleware already guards routes, this is the defense-in-depth layer
 * that also gives pages typed, ready-to-use session data.
 */
export async function getCurrentSession(): Promise<CurrentSession> {
  const supabase = createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login");

  // maybeSingle(): distinguishes a genuinely-missing profile (data: null,
  // error: null) from a real fetch/DB error, which we log instead of
  // silently treating the same as "unauthorized" — this was the source of
  // intermittent false "Access Denied" results for valid Admin sessions.
  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("id, full_name, email, role, avatar_url, is_active")
    .eq("id", user.id)
    .maybeSingle();

  if (profileError) {
    console.error("getCurrentSession: failed to load profile:", profileError.message);
  }

  if (!profile || !profile.is_active) redirect("/unauthorized");

  const { data: employee } = await supabase
    .from("employees")
    .select("id")
    .eq("profile_id", user.id)
    .maybeSingle();

  return {
    userId: profile.id,
    email: profile.email,
    fullName: profile.full_name,
    role: profile.role,
    avatarUrl: profile.avatar_url,
    employeeId: employee?.id ?? null,
  };
}

/** Throws (redirects) unless the current session's role matches. */
export async function requireRole(role: AppRole): Promise<CurrentSession> {
  const session = await getCurrentSession();
  if (session.role !== role) redirect("/unauthorized");
  return session;
}
