import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import type { Database } from "@/types/database";

/**
 * IMPORTANT: Next.js's App Router patches the global `fetch` and caches
 * GET requests by default (the Data Cache). @supabase/ssr's client uses
 * that same global fetch internally, so every `.from(...).select(...)`
 * call issued from a Server Component/Action was silently eligible for
 * that cache — with no relation to `revalidatePath()`, which only
 * invalidates the Next.js Route Cache, not this fetch-level Data Cache.
 * This was the root cause of employees seeing a stale office location
 * after an Admin update, and of intermittent false "Access Denied"
 * results from stale/failed profile-role reads. Forcing `cache: "no-store"`
 * on every Supabase request makes every read hit the database directly,
 * which is the correct behavior for a multi-user, frequently-mutated
 * HRIS — this app has no page that benefits from stale reads.
 */
function noStoreFetch(input: RequestInfo | URL, init?: RequestInit) {
  return fetch(input, { ...init, cache: "no-store" });
}

/**
 * Supabase client for use in Server Components, Server Actions and Route Handlers.
 * Reads/writes the auth session via Next.js cookies. Uses the anon key —
 * RLS policies enforce authorization, so this is safe to use per-request.
 */
export function createClient() {
  const cookieStore = cookies();

  return createServerClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      global: { fetch: noStoreFetch },
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) => {
              cookieStore.set(name, value, options);
            });
          } catch {
            // Called from a Server Component without a mutable cookie store.
            // Safe to ignore when middleware is refreshing the session.
          }
        },
      },
    }
  );
}

/**
 * Admin client using the service role key. SERVER-SIDE ONLY.
 * Bypasses RLS — use only for trusted server operations such as:
 * creating auth users from the Admin UI, generating signed URLs, etc.
 * Never import this file from a Client Component.
 */
export function createAdminClient() {
  return createServerClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    {
      global: { fetch: noStoreFetch },
      cookies: {
        getAll() {
          return [];
        },
        setAll() {},
      },
    }
  );
}
