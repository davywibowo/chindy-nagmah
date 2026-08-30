import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatCurrencyIDR(amount: number) {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(amount);
}

/**
 * All attendance/leave timestamps are displayed in Asia/Jakarta (WIB,
 * UTC+7) regardless of where this code runs. Without pinning `timeZone`
 * explicitly, `Intl.DateTimeFormat` falls back to the *runtime's* local
 * timezone — which is the browser's zone in a Client Component but the
 * server's system zone in a Server Component. On a server running in UTC,
 * that produced the exact "Card: 08:15 vs Riwayat: 01:15" mismatch (a
 * 7-hour gap = the WIB offset). Database values are untouched — Postgres
 * `timestamptz` always stores UTC internally; only this display layer is
 * being pinned to a fixed zone.
 */
export const JAKARTA_TIMEZONE = "Asia/Jakarta";

export function formatDate(date: string | Date) {
  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: JAKARTA_TIMEZONE,
  }).format(new Date(date));
}

export function formatTime(date: string | Date) {
  return new Intl.DateTimeFormat("id-ID", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: JAKARTA_TIMEZONE,
    hour12: false,
  }).format(new Date(date));
}

export function formatDateTime(date: string | Date) {
  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: JAKARTA_TIMEZONE,
    hour12: false,
  }).format(new Date(date));
}

/**
 * Today's calendar date in Asia/Jakarta as "YYYY-MM-DD", for use anywhere
 * `attendance_date` (or similar day-bucketing) is computed. Deliberately
 * NOT `new Date().toISOString().slice(0, 10)`: `toISOString()` is always
 * UTC, so between 17:00–23:59 UTC (i.e. 00:00–06:59 the *next* day in
 * Jakarta) that would silently record the wrong, previous day for anyone
 * checking in during Jakarta's early morning — a real bug whenever the
 * server's system clock is UTC, which is the common case in hosting.
 * `en-CA` is used purely because it happens to format as YYYY-MM-DD.
 */
export function getJakartaDateString(date: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: JAKARTA_TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

/**
 * The wall-clock hour/minute a given instant corresponds to in Asia/Jakarta,
 * as plain integers — used for late-detection so the comparison is never
 * affected by the server's own system timezone (Date.prototype.getHours()/
 * setHours() operate in the *server's local* zone, which previously made
 * "late" detection silently wrong whenever the server wasn't already
 * running in WIB).
 */
export function getJakartaTimeParts(date: Date = new Date()): { hour: number; minute: number } {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: JAKARTA_TIMEZONE,
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(date);

  const hour = Number(parts.find((p) => p.type === "hour")?.value ?? "0");
  const minute = Number(parts.find((p) => p.type === "minute")?.value ?? "0");
  // "24" shows up for midnight with hour12:false in some environments;
  // normalize it to 0 so downstream minute-of-day math stays correct.
  return { hour: hour === 24 ? 0 : hour, minute };
}

/**
 * The current year in Asia/Jakarta. Used anywhere "this year's" leave
 * balance is seeded or looked up, so the boundary around New Year's is
 * resolved the same way the calendar date above is (server-local
 * `Date.prototype.getFullYear()` would use the wrong year for a few hours
 * around midnight WIB on a UTC server).
 */
export function getJakartaYear(date: Date = new Date()): number {
  return Number(getJakartaDateString(date).slice(0, 4));
}

/**
 * Working days (excludes Saturday/Sunday) between two date-only strings,
 * inclusive of both ends — e.g. Friday→Monday = 2 (Fri, Mon; Sat/Sun
 * excluded), Monday→Friday = 5. Used everywhere a leave request's day
 * count matters (creation, balance validation, approval) so the UI and
 * the database can never disagree about how many days a request costs.
 * UTC-explicit for the same reason as the attendance-sync loop in
 * services/leave.ts: these are pure calendar dates with no time-of-day
 * meaning, so plain (non-UTC) getDate()/setDate() would be one day off on
 * a server running in a negative-UTC-offset timezone.
 */
export function calculateWorkingDays(startDate: string, endDate: string): number {
  const start = new Date(startDate);
  const end = new Date(endDate);
  let count = 0;
  for (let d = new Date(start); d <= end; d.setUTCDate(d.getUTCDate() + 1)) {
    const dayOfWeek = d.getUTCDay(); // 0 = Sunday, 6 = Saturday
    if (dayOfWeek !== 0 && dayOfWeek !== 6) count++;
  }
  return count;
}

/**
 * Distance in meters between two lat/lng points (Haversine formula).
 * Used both client-side (for the "X meters away" UI hint) and — the
 * authoritative check — server-side before accepting a check-in/out.
 */
export function distanceInMeters(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
) {
  const R = 6371000; // Earth radius in meters
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}
