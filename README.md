# HRIS Fajar Benua — Phase 1, 2 & 3

Web-based HRIS for Fajar Benua. Next.js (App Router) + TypeScript + Supabase (Auth, Postgres, RLS) + Tailwind CSS.

## Phase 1 — Foundation ✅

- Project setup (Next.js, TypeScript, Tailwind, Supabase clients)
- Full database schema for all modules (`supabase/001_schema.sql`) so later phases don't require breaking migrations
- Row Level Security for every table (`supabase/002_rls_policies.sql`) — authorization is enforced in Postgres, not just in the UI
- Supabase Auth: login, logout, forgot/reset password, protected routes via middleware, role-based redirect
- Role system (Admin / HRD / Karyawan) with a role-aware sidebar and layouts
- Employee Management (Admin): create employee account (creates the Auth user + profile + employee row), list with department/position/status
- Dashboards for all three roles wired to live Supabase queries
- Audit log write path

## Phase 2 — Attendance ✅ (bugfixed)

- **Geolocation check-in/out** (`components/attendance/check-in-card.tsx`) — mobile-first card matching the spec's wireframe: browser Geolocation API, live "N meter dari kantor" hint, CHECK IN / CHECK OUT buttons
- **Server-side radius + accuracy validation** (`services/attendance.ts`) — the client-side distance is only a UI hint; every check-in/out re-validates distance and GPS accuracy on the server using `distanceInMeters()` before writing to the database. GPS accuracy worse than 150m is rejected; the allowed radius is `radius_meters + accuracy` (see "Known bugs fixed" below for why). The code does **not** claim to fully prevent mock/fake GPS.
- **Late detection** — computed server-side from `system_settings.work_start_time` + `late_tolerance_minutes` (read via the service-role client, since `system_settings` is admin-only under RLS)
- **One check-in/out per day** enforced (checked server-side; DB has a `unique(employee_id, attendance_date)` constraint as a second line of defense)
- **Office location config** (Admin → Pengaturan): lat/lng/radius form, with a "use my current location" button. A DB-level unique index guarantees exactly one active office location at all times (`supabase/005_office_location_singleton.sql`)
- **Attendance history** (Employee → Absensi Saya): paginated table of the employee's own records
- **HR/Admin attendance monitoring** (HR & Admin → Absensi): search by name, filter by status/date range, pagination, CSV export
- Audit log entries for check-in, check-out, and office location changes

### Known bugs fixed (post end-to-end testing)

A round of manual end-to-end testing surfaced four bugs, all now fixed:

1. **Employee not seeing the Admin's latest office location / valid check-ins rejected as "outside radius".** Root cause: `lib/supabase/server.ts`'s Supabase client never set `cache: "no-store"`, so Next.js's Data Cache could silently serve stale `office_locations` reads — completely independent of `revalidatePath()`, which only invalidates the Route Cache, not this fetch-level cache. Compounding this, `upsertOfficeLocation` only revalidated `/admin/settings` (not the employee/HR pages that also read it), and could insert a *second* "active" row if it ever ran with a stale id, after which `getActiveOfficeLocation()` had no reliable way to pick the right one. Fixed by: forcing `cache: "no-store"` on every server-side Supabase client, having `upsertOfficeLocation` resolve the current active row itself (never trusting a client-supplied id), revalidating every page that reads office location, and adding a DB-level unique index so at most one row can ever be `is_active = true` (`005_office_location_singleton.sql`). A bounded, server-computed accuracy buffer (`radius_meters + accuracy`, capped by the existing 150m accuracy rejection) was also added so ordinary GPS noise doesn't reject a genuine at-the-office check-in — the distance itself is still always recalculated server-side from the submitted coordinates, never trusted from the client.
2. **Intermittent "Access Denied" for valid Admin/HRD/Karyawan sessions.** Same root cause (missing `cache: "no-store"`) plus `middleware.ts` and `services/session.ts` using `.single()` on the profile lookup without checking the returned `error` — any transient fetch hiccup was silently treated identically to "no profile / deactivated account". Fixed by adding `cache: "no-store"` everywhere and switching to `.maybeSingle()` with the error logged (still fails closed/redirects on a real error — this is a diagnostics improvement, not a security relaxation).
3. **Dashboard hydration mismatch** ("Server: Selamat Pagi" vs "Client: Selamat Siang"). Root cause: the check-in card computed `new Date().getHours()` directly during render, including the server's SSR pass — since the server's clock/timezone can differ from the browser's local time, the SSR-rendered greeting could disagree with the client's first render, which React reports as a hydration error. Fixed by rendering a fixed, timezone-agnostic default on first render and only swapping in the real greeting from a `useEffect` after mount (React only diffs the *first* client render against the server HTML, so a post-mount state update is always safe). The same class of bug was pre-emptively fixed in the sidebar's copyright year (now computed once in the Server Component layout and passed down as a prop) and the "add employee" form's default hire date (now left blank instead of defaulting to `new Date()`).
4. Verified separately and confirmed correct (no changes needed): the Haversine formula in `lib/utils.ts`, its usage/argument order on both client and server, and that RLS (`office_locations_select_all`) already permitted the legitimate reads needed for this flow — none of these were touched, per the "don't weaken RLS/security" constraint.
5. **"Invalid Server Actions request" / check-in failing only when testing through a dev tunnel** (VS Code Dev Tunnels, ngrok, Cloudflare Tunnel, etc). This one isn't an app bug: Next.js's Server Actions compare the request's `Origin` header against the host the dev server thinks it's running on (`localhost:3000`), and abort as a CSRF defense when they don't match — which they never will through a tunnel, since the browser's Origin is the tunnel's public hostname. Fixed by adding an opt-in `DEV_TUNNEL_ORIGINS` env var (see `.env.local.example`) that allow-lists exactly the hostname you're tunneling through for `experimental.serverActions.allowedOrigins` in `next.config.js`. Unset (the default), behavior is unchanged — this does not weaken the CSRF check for normal or production use, it only opts in a specific hostname you control for local testing.

### Testing on a phone through a dev tunnel

1. Start your tunnel (VS Code Dev Tunnels, ngrok, Cloudflare Tunnel, ...) pointing at port 3000 and note the public hostname it gives you, e.g. `vfpkjz34-3000.asse.devtunnels.ms`.
2. Add `DEV_TUNNEL_ORIGINS=vfpkjz34-3000.asse.devtunnels.ms` to `.env.local` (hostname only, no `https://`, no path).
3. Restart `npm run dev` (env vars and `next.config.js` are only read at server start).
4. Make sure the tunnel URL you open on the phone is **https**. The Geolocation API is blocked by mobile browsers on any non-secure origin except `localhost` — a plain `http://<lan-ip>:3000` link will not be able to get a GPS reading at all. Tunnels like devtunnels.ms/ngrok give you https automatically; that's the point of using one instead of a raw LAN IP.
5. If the tunnel hostname changes (e.g. a new Dev Tunnels session), update `DEV_TUNNEL_ORIGINS` and restart the dev server again.

## Phase 3 — Leave Management ✅

- `services/leave.ts` — leave types, balances, create/cancel request, HR review (approve/reject) with balance-deduction guarded against double-processing (`leave_requests.balance_applied`), and syncing approved-leave days into `attendance` as status `leave`
- `services/notifications.ts` — create (service-role only, per RLS), list, mark-as-read
- `supabase/004_storage.sql` — Storage bucket + RLS for leave attachment uploads
- **Employee → Cuti** (`app/employee/leave`): balance cards per leave type, request form (type, date range, reason, optional attachment upload to Supabase Storage), request history with a cancel action while still pending
- **HR/Admin → Cuti / Pengajuan Cuti** (`app/hr/leave`, `app/admin/leave`): search/filter by employee name and status, paginated table, approve/reject dialog with optional notes
- **Notifications** (`app/*/notifications`) for all three roles: unread count, mark one or all as read. Fired automatically on leave submission (notifies HR/Admin), approval, and rejection (notifies the employee)
- New employee accounts are seeded with the current year's leave balance for every active leave type, using each type's default annual allotment (`services/employees.ts`)

Not yet built (scheduled per the roadmap): payroll & payslip UI (Phase 4), full audit log viewer / permission hardening / polish (Phase 5).

## Batch A — Attendance/Leave polish, timezone fixes ✅

- **Timezone bug fixed at the root**: `formatDate`/`formatTime` now pin `timeZone: "Asia/Jakarta"` — previously they used whatever the runtime's local zone happened to be, which differs between a Server Component (server's zone) and a Client Component (browser's zone), producing exactly the "Card 08:15 vs Riwayat 01:15" symptom (a 7-hour gap = the WIB offset). `attendance_date` and late-detection were separately broken the same way (`toISOString()`/`Date.setHours()` are UTC/server-local respectively) and are now computed via `getJakartaDateString()`/`getJakartaTimeParts()` in `lib/utils.ts` — used consistently across `services/attendance.ts`, `services/dashboard.ts`, `services/leave.ts`, `services/employees.ts`.
- Employee dashboard's attendance card redesigned — check-in/out times are now large, prominent (`text-3xl`/`text-4xl`), in their own card.
- Leave attachment is optional for every leave type (previously hard-required for Sick/Special Leave); 2MB limit enforced both client-side (UX) and at the Supabase Storage bucket level (`006_leave_attachment_limits.sql` — real server-side enforcement, not just JS).
- Admin/HRD can view a leave request's attachment via a short-lived signed URL (`getLeaveAttachmentSignedUrl` — uses the regular RLS-scoped client, not the service-role key).
- Employee leave history restructured from a wide table into a compact list + "Detail" modal (`LeaveRequestDetailDialog`) showing every field without truncation.
- Admin/HRD dashboards show a real unread-notification count card (`NotificationSummaryCard`), not a placeholder.

## Batch B — Employee ID login, bulk Excel import ✅

- **Hybrid login**: the single login field detects "@" — with it, the existing Admin/HRD email + browser-side flow runs completely unchanged (`services/auth.ts` untouched); without it, the input is treated as an Employee ID and resolved to an email server-side (`services/employee-login.ts`, using the service-role client for that one lookup only) before signing in — the resolved email is never sent to the browser.
- **First-login forced password change**: imported accounts get `profiles.must_change_password = true`; middleware redirects them to `/change-password` before anything else, regardless of which login path they used. Clears back to `false` via `completeFirstPasswordChange` once they set their own password.
- **Bulk Excel import** (`services/import.ts`, `components/import/employee-import-wizard.tsx`), reachable from Admin/HRD → Karyawan → Import Excel:
  - Upload → parsed and fully validated server-side (`xlsx` package, server-only — it never reaches the client bundle) before anything is created: missing/duplicate Employee ID, duplicate/invalid email, unresolvable Department/Position name are all caught up front and reported per-row.
  - Processing runs in batches of 30 (configurable), driven by the browser calling `processNextImportBatch()` repeatedly rather than one long request for all 600 rows — avoids timeouts and lets progress be shown as it happens.
  - **Resumable, no duplicate accounts**: job/row state lives in `import_jobs`/`import_job_items`; a batch call only ever touches rows still `status = 'pending'`, so re-running it after a closed tab or dropped connection picks up where it left off instead of re-creating already-succeeded accounts. As agreed, this relies on the browser tab staying open while a batch is in flight — there's no background worker/queue behind it.
  - Temporary passwords are 8 characters, generated per-employee with `crypto.randomInt` (`lib/password.ts`), never a shared default.
  - Credential Excel is generated on demand and the `temporary_password` column is cleared immediately after — the file is the only place those passwords exist after that point; a second export attempt shows blank passwords for already-cleared rows, by design.
  - New employees created this way are seeded with leave balances the same way single "Tambah Karyawan" accounts are (`seedLeaveBalancesForEmployee()`, extracted as a shared helper in `services/employees.ts` so both paths can't silently drift apart).
- New table `import_jobs`/`import_job_items` and `profiles.must_change_password` column added via `007_employee_id_login_and_import.sql` — RLS restricts both new tables to Admin/HRD, same as the rest of Employee Management.

## 1. Set up Supabase

1. Create a project at [supabase.com](https://supabase.com).
2. In the SQL editor, run these files **in order**:
   - `supabase/001_schema.sql`
   - `supabase/002_rls_policies.sql`
   - `supabase/003_seed.sql`
   - `supabase/004_storage.sql`
   - `supabase/005_office_location_singleton.sql`
   - `supabase/006_leave_attachment_limits.sql`
   - `supabase/007_employee_id_login_and_import.sql`
3. In **Project Settings → API**, copy the Project URL, `anon` public key, and `service_role` key.
4. Copy `.env.local.example` to `.env.local` and fill in the three values. Never commit `.env.local` or expose the service role key to the browser.

> **Already have a Supabase project from an earlier batch?** Just run whichever of `004`–`007` you haven't yet — they're all additive, none of them touch `001`–`003`.

## 2. Create the first Admin account

The app has no public self-registration for staff — accounts are created by an Admin. To bootstrap the very first Admin:

1. In the Supabase dashboard, go to **Authentication → Users → Add user**, create your admin's email/password, and set `user_metadata` to `{"full_name": "Nama Anda", "role": "admin"}`.
2. The `handle_new_user` trigger creates the matching `profiles` row automatically with `role = 'admin'`.
3. Log in at `/login` with that account — you'll land on `/admin/dashboard` and can create HRD/Karyawan accounts from **Karyawan → Tambah Karyawan** from there on.

## 3. Run locally

```bash
npm install
npm run dev
```

Open http://localhost:3000 — you'll be redirected to `/login`.

## 4. Project structure

```
app/
  (auth)/login, forgot-password, reset-password    Public auth pages
  admin/, hr/, employee/                            Role-guarded sections (each has its own layout.tsx)
  unauthorized/                                     Shown for role mismatch or deactivated accounts
components/
  layout/     Sidebar, Topbar, DashboardShell (responsive: desktop sidebar, mobile drawer)
  ui/         StatCard, StatusBadge, PhasePlaceholder
  employees/  CreateEmployeeForm
lib/
  supabase/   Browser client, Server client + Admin (service-role) client, middleware session refresh
  validation.ts  Zod schemas — validated again server-side inside services/, never trust client input alone
  nav.ts      Per-role navigation config
  utils.ts    cn(), formatters, Haversine distance (used later for attendance radius checks)
services/     Server-side data access + Server Actions (employees, dashboard stats, audit log, session/role guards)
types/        App types + hand-authored Supabase Database type (regenerate once the project is live)
supabase/     SQL migrations: schema, RLS policies, seed data
middleware.ts Refreshes the Supabase session, guards routes, redirects by role
```

## 5. Security notes

- **RLS is the real authorization boundary.** Every table has RLS enabled; policies mirror the RBAC matrix in the spec (e.g. an employee can only ever read their own attendance/leave/payroll rows). Frontend route guards (`middleware.ts`, `requireRole()`) are a UX layer on top, not the security layer.
- The **service role key** is only ever imported from files under `services/` that run on the server (Server Actions/Route Handlers) — never from a Client Component. `lib/supabase/server.ts`'s `createAdminClient()` is the only place it's used.
- Payroll amounts are locked from further HRD edits once a payroll leaves `draft` status (DB trigger); only admin can correct a finalized/published record.
- Role and active-status changes on `profiles` are blocked for non-admins at the database level (DB trigger), not just hidden in the UI.
- Employees are never hard-deleted — `employment_status`/`is_active` toggles preserve attendance/leave/payroll history.

## 6. Next steps (Phase 4)

Payroll: payroll data entry/calculation (gross/net per the formula already encoded in `payrolls`' generated columns), draft → finalized → published status workflow, PDF payslip generation, and the employee payslip view (already gated by RLS to `status = 'published'` rows only).
