import { NextResponse, type NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/middleware";
import { createServerClient } from "@supabase/ssr";
import type { Database } from "@/types/database";
import type { AppRole } from "@/types";

const ROLE_HOME: Record<AppRole, string> = {
  admin: "/admin/dashboard",
  hrd: "/hr/dashboard",
  karyawan: "/employee/dashboard",
};

const ROLE_PREFIX: Record<string, AppRole> = {
  "/admin": "admin",
  "/hr": "hrd",
  "/employee": "karyawan",
};

const PUBLIC_PATHS = ["/login", "/forgot-password", "/reset-password", "/unauthorized"];

// Requires an authenticated session (so NOT in PUBLIC_PATHS — an anonymous
// visitor is still sent to /login for it), but isn't under any role prefix
// and needs its own redirect rules below rather than the ROLE_PREFIX check.
const CHANGE_PASSWORD_PATH = "/change-password";

/**
 * Root cause of the intermittent "Access Denied after refresh" bug: every
 * `NextResponse.redirect(...)` call below used to build a brand-new
 * response object, which silently discarded any refreshed session cookies
 * `updateSession()` had just attached to `response`. Supabase's refresh
 * token is single-use/rotating — losing the newly-issued one on a redirect
 * left the browser holding an already-consumed refresh token, which then
 * failed auth on the very next request and looked exactly like a random
 * logout. Every redirect must go through this helper instead of calling
 * `NextResponse.redirect()` directly, so the refreshed cookies always ride
 * along with it.
 */
function redirectWithSession(request: NextRequest, response: NextResponse, url: string) {
  const redirectResponse = NextResponse.redirect(new URL(url, request.url));
  response.cookies.getAll().forEach((cookie) => {
    redirectResponse.cookies.set(cookie);
  });
  return redirectResponse;
}

export async function middleware(request: NextRequest) {
  const { response, user } = await updateSession(request);
  const path = request.nextUrl.pathname;

  const isPublic = PUBLIC_PATHS.some((p) => path === p || path.startsWith(`${p}/`));
  const matchedPrefix = Object.keys(ROLE_PREFIX).find(
    (prefix) => path === prefix || path.startsWith(`${prefix}/`)
  );

  // Not logged in and hitting a protected area -> send to login.
  if (!user && !isPublic && path !== "/") {
    const redirectUrl = new URL("/login", request.url);
    redirectUrl.searchParams.set("redirectTo", path);
    return redirectWithSession(request, response, redirectUrl.toString());
  }

  // Logged in: fetch role to route/guard properly. Kept lightweight —
  // this table is tiny and indexed by primary key.
  if (user) {
    const supabase = createServerClient<Database>(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      {
        global: {
          fetch: (input: RequestInfo | URL, init?: RequestInit) =>
            fetch(input, { ...init, cache: "no-store" }),
        },
        cookies: {
          getAll() {
            return request.cookies.getAll();
          },
          setAll() {},
        },
      }
    );

    // maybeSingle(): a genuinely-missing profile (0 rows) resolves to
    // `data: null, error: null` instead of throwing a PGRST error — the
    // `error` case below is then reserved for real fetch/DB failures,
    // which we log instead of silently mistaking for "unauthorized".
    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("role, is_active, must_change_password")
      .eq("id", user.id)
      .maybeSingle();

    if (profileError) {
      console.error("middleware: failed to load profile for role check:", profileError.message);
    }

    // Logged in but no profile row or deactivated account -> block.
    if (!profile || profile.is_active === false) {
      if (path !== "/unauthorized") {
        return redirectWithSession(request, response, "/unauthorized");
      }
      return response;
    }

    const role = profile.role;

    // Imported employees must set their own password before doing anything
    // else — this check runs before the login/root and role-prefix checks
    // below so it can't be bypassed by landing on any other route first.
    if (profile.must_change_password) {
      if (path !== CHANGE_PASSWORD_PATH) {
        return redirectWithSession(request, response, CHANGE_PASSWORD_PATH);
      }
      return response;
    }
    // Password already set — /change-password has nothing to do here.
    if (path === CHANGE_PASSWORD_PATH) {
      return redirectWithSession(request, response, ROLE_HOME[role]);
    }

    // Logged in and visiting /login or / -> send to their dashboard.
    if (path === "/login" || path === "/") {
      return redirectWithSession(request, response, ROLE_HOME[role]);
    }

    // Visiting a role-prefixed area that isn't theirs -> unauthorized.
    if (matchedPrefix && ROLE_PREFIX[matchedPrefix] !== role) {
      return redirectWithSession(request, response, "/unauthorized");
    }
  }

  return response;
}

export const config = {
  matcher: [
    /*
     * Match all paths except static files, images, and Next internals.
     */
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
