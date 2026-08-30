"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { MapPin, Loader2, CheckCircle2, Globe, Clock } from "lucide-react";
import { checkIn, checkOut } from "@/services/attendance";
import { distanceInMeters, formatTime } from "@/lib/utils";

interface OfficeLocation {
  latitude: number;
  longitude: number;
  radius_meters: number;
  name: string;
}

interface TodayAttendance {
  check_in: string | null;
  check_out: string | null;
  status: string | null;
  check_in_ip?: string | null;
}

interface CheckInCardProps {
  fullName: string;
  officeLocation: OfficeLocation | null;
  todayAttendance: TodayAttendance;
  /**
   * Computed server-side (Server Component, Asia/Jakarta) and passed in as
   * a prop rather than computed here — same reasoning as the greeting
   * below: a value baked into the server-rendered HTML is guaranteed to
   * match the client's first render exactly, since it's never recomputed
   * client-side, only displayed.
   */
  dateLabel: string;
}

type GeoState =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "ready"; latitude: number; longitude: number; accuracy: number }
  | { status: "error"; message: string };

function formatDuration(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = Math.round(minutes % 60);
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

export function CheckInCard({ fullName, officeLocation, todayAttendance, dateLabel }: CheckInCardProps) {
  const router = useRouter();
  const [geo, setGeo] = useState<GeoState>({ status: "idle" });
  const [actionError, setActionError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState<"in" | "out" | null>(null);
  // Same hydration-safety reasoning as before (see getGreeting): "now"
  // changes every second and the server's clock can legitimately differ
  // from the browser's, so it starts null (rendered identically on server
  // and the client's first pass) and is only ever set from useEffect.
  const [now, setNow] = useState<Date | null>(null);
  const [greeting, setGreeting] = useState("Selamat Datang");

  useEffect(() => {
    setGreeting(getGreeting());
    setNow(new Date());
    // Elapsed work duration only needs to visibly tick while still
    // checked in — a 30s interval keeps it looking live without
    // re-rendering every second for no real benefit.
    const interval = setInterval(() => setNow(new Date()), 30_000);
    return () => clearInterval(interval);
  }, []);

  function locate() {
    if (!("geolocation" in navigator)) {
      setGeo({ status: "error", message: "Browser Anda tidak mendukung lokasi." });
      return;
    }
    if (!window.isSecureContext) {
      setGeo({
        status: "error",
        message:
          "Halaman ini dibuka lewat koneksi yang tidak aman (bukan HTTPS). Browser memblokir akses lokasi di luar HTTPS/localhost — gunakan tautan HTTPS (mis. lewat ngrok/Cloudflare Tunnel) untuk mengetes di HP.",
      });
      return;
    }
    setGeo({ status: "loading" });
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setGeo({
          status: "ready",
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
          accuracy: pos.coords.accuracy,
        });
      },
      (err) => {
        setGeo({
          status: "error",
          message:
            err.code === err.PERMISSION_DENIED
              ? "Izin lokasi ditolak. Aktifkan izin lokasi untuk melakukan absensi."
              : err.code === err.TIMEOUT
              ? "Waktu mendapatkan lokasi habis. Pastikan GPS aktif dan coba lagi."
              : "Gagal mendapatkan lokasi. Coba lagi.",
        });
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
    );
  }

  useEffect(() => {
    locate();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const distance = useMemo(() => {
    if (geo.status !== "ready" || !officeLocation) return null;
    return Math.round(distanceInMeters(geo.latitude, geo.longitude, officeLocation.latitude, officeLocation.longitude));
  }, [geo, officeLocation]);

  const withinRadius = distance !== null && officeLocation ? distance <= officeLocation.radius_meters : null;

  async function handleCheckIn() {
    if (geo.status !== "ready") return;
    setActionError(null);
    setSubmitting("in");
    try {
      const result = await checkIn({ latitude: geo.latitude, longitude: geo.longitude, accuracy: geo.accuracy });
      if (!result.success) {
        setActionError(result.error ?? "Gagal check-in");
      } else {
        router.refresh();
      }
    } finally {
      setSubmitting(null);
    }
  }

  async function handleCheckOut() {
    if (geo.status !== "ready") return;
    setActionError(null);
    setSubmitting("out");
    try {
      const result = await checkOut({ latitude: geo.latitude, longitude: geo.longitude, accuracy: geo.accuracy });
      if (!result.success) {
        setActionError(result.error ?? "Gagal check-out");
      } else {
        router.refresh();
      }
    } finally {
      setSubmitting(null);
    }
  }

  const hasCheckedIn = !!todayAttendance.check_in;
  const hasCheckedOut = !!todayAttendance.check_out;

  const durationMinutes = useMemo(() => {
    if (!todayAttendance.check_in) return null;
    const start = new Date(todayAttendance.check_in).getTime();
    const end = todayAttendance.check_out ? new Date(todayAttendance.check_out).getTime() : now?.getTime();
    if (!end) return null;
    return Math.max((end - start) / 60000, 0);
  }, [todayAttendance.check_in, todayAttendance.check_out, now]);

  return (
    <div className="overflow-hidden rounded-card bg-brand-900 text-white shadow-card">
      <div className="px-6 pt-6">
        <p className="text-sm text-brand-300">{greeting}</p>
        <h2 className="font-display text-xl font-semibold text-brand-100">{fullName.split(" ")[0]}</h2>
        <p className="mt-1 text-sm text-brand-100">{dateLabel}</p>
      </div>

      <div className="px-6 pb-6 pt-5">
        <div className="mb-5 flex items-start gap-2.5 rounded-lg bg-white/10 px-4 py-3">
          <MapPin className="mt-0.5 h-4.5 w-4.5 shrink-0 text-brand-100" />
          <div className="text-sm">
            {!officeLocation && <p className="text-status-warning">Lokasi kantor belum dikonfigurasi.</p>}
            {officeLocation && geo.status === "loading" && <p className="text-brand-100">Mendapatkan lokasi Anda…</p>}
            {officeLocation && geo.status === "error" && <p className="text-rose-300">{geo.message}</p>}
            {officeLocation && geo.status === "ready" && distance !== null && (
              <p className={withinRadius ? "text-emerald-300" : "text-rose-300"}>
                {officeLocation.name} · {distance} meter {withinRadius ? "(dalam radius)" : "(di luar radius)"}
              </p>
            )}
            {geo.status !== "loading" && (
              <button onClick={locate} className="mt-1 text-xs font-medium text-accent-400 hover:underline">
                Perbarui lokasi
              </button>
            )}
          </div>
        </div>

        {actionError && (
          <div className="mb-4 rounded-lg bg-status-dangerBg px-3.5 py-2.5 text-sm text-status-danger">
            {actionError}
          </div>
        )}

        {!hasCheckedIn && (
          <button
            onClick={handleCheckIn}
            disabled={geo.status !== "ready" || submitting !== null || !officeLocation}
            className="btn-primary w-full py-3.5 text-base"
          >
            {submitting === "in" && <Loader2 className="h-4 w-4 animate-spin" />}
            CHECK IN
          </button>
        )}

        {hasCheckedIn && !hasCheckedOut && (
          <button
            onClick={handleCheckOut}
            disabled={geo.status !== "ready" || submitting !== null || !officeLocation}
            className="btn-primary w-full py-3.5 text-base"
          >
            {submitting === "out" && <Loader2 className="h-4 w-4 animate-spin" />}
            CHECK OUT
          </button>
        )}

        {hasCheckedIn && hasCheckedOut && (
          <div className="flex items-center justify-center gap-2 rounded-lg bg-status-successBg py-3.5 text-sm font-medium text-status-success">
            <CheckCircle2 className="h-4.5 w-4.5" />
            Absensi hari ini selesai · Masuk {formatTime(todayAttendance.check_in!)} · Keluar{" "}
            {formatTime(todayAttendance.check_out!)}
          </div>
        )}

        <div className="mt-5 flex items-center justify-between border-t border-white/15 pt-4 text-sm">
          <div>
            <p className="text-brand-300">Check-in</p>
            <p className="font-display text-lg font-semibold tabular-nums">
              {todayAttendance.check_in ? formatTime(todayAttendance.check_in) : "--:--"}
            </p>
          </div>
          <span className="text-brand-300">→</span>
          <div className="text-right">
            <p className="text-brand-300">Check-out</p>
            <p className="font-display text-lg font-semibold tabular-nums">
              {todayAttendance.check_out ? formatTime(todayAttendance.check_out) : "--:--"}
            </p>
          </div>
        </div>

        {(todayAttendance.check_in_ip || durationMinutes !== null) && (
          <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
            {todayAttendance.check_in_ip && (
              <div className="flex items-center gap-1.5 rounded-lg bg-white/10 px-3 py-2">
                <Globe className="h-3.5 w-3.5 text-brand-300" />
                <span className="truncate text-brand-100">{todayAttendance.check_in_ip}</span>
              </div>
            )}
            {durationMinutes !== null && (
              <div className="flex items-center gap-1.5 rounded-lg bg-white/10 px-3 py-2">
                <Clock className="h-3.5 w-3.5 text-brand-300" />
                <span className="text-brand-100">Durasi: {formatDuration(durationMinutes)}</span>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function getGreeting() {
  const hour = new Date().getHours();
  if (hour < 11) return "Selamat Pagi";
  if (hour < 15) return "Selamat Siang";
  if (hour < 18) return "Selamat Sore";
  return "Selamat Malam";
}
