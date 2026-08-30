"use server";

import { createClient, createAdminClient } from "@/lib/supabase/server";

interface SignInResult {
  success: boolean;
  error?: string;
}

/**
 * Employee-ID login path. Only used when the login form's identifier field
 * doesn't look like an email — Admin/HRD keep using the original
 * email + browser-side `signInWithPassword` flow in services/auth.ts,
 * completely untouched by this.
 */
export async function signInWithEmployeeId(employeeId: string, password: string): Promise<SignInResult> {
  const trimmedId = employeeId.trim();
  if (!trimmedId || !password) {
    return { success: false, error: "ID Karyawan dan password wajib diisi." };
  }

  // Resolving Employee ID -> email requires reading employees/profiles
  // before the caller is authenticated, which RLS correctly forbids for
  // an anonymous request — so this one narrow, read-only lookup goes
  // through the service-role client. The resolved email is used only in
  // this same server-side call to sign in; it is never returned to the
  // client in the response below.
  const admin = createAdminClient();

  const { data: employee } = await admin
    .from("employees")
    .select("profile_id")
    .ilike("employee_code", trimmedId)
    .maybeSingle();

  // Same generic message whether the ID doesn't exist or the password is
  // wrong — don't let this endpoint be used to enumerate valid Employee IDs.
  const genericError = "ID Karyawan atau password salah.";
  if (!employee) {
    return { success: false, error: genericError };
  }

  const { data: profile } = await admin
    .from("profiles")
    .select("email, is_active")
    .eq("id", employee.profile_id)
    .maybeSingle();

  if (!profile || !profile.is_active) {
    return { success: false, error: genericError };
  }

  // The request-scoped client (anon key + this request's cookie jar) is
  // used for the actual sign-in so Supabase's own `setAll` cookie handler
  // attaches the new session to this response — the same mechanism the
  // email login path relies on, just invoked server-side here instead of
  // in the browser.
  const supabase = createClient();
  const { error } = await supabase.auth.signInWithPassword({ email: profile.email, password });

  if (error) {
    return { success: false, error: genericError };
  }

  return { success: true };
}
