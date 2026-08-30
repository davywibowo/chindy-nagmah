"use client";

import { useState } from "react";
import { Loader2, LocateFixed } from "lucide-react";
import { officeLocationSchema, type OfficeLocationInput } from "@/lib/validation";
import { upsertOfficeLocation, type OfficeLocation } from "@/services/office-location";

export function OfficeLocationForm({ office }: { office: OfficeLocation | null }) {
  const [form, setForm] = useState<OfficeLocationInput>({
    name: office?.name ?? "Kantor Pusat Fajar Benua",
    latitude: office?.latitude ?? -6.2,
    longitude: office?.longitude ?? 106.816666,
    radius_meters: office?.radius_meters ?? 100,
  });
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [loading, setLoading] = useState(false);
  const [locating, setLocating] = useState(false);

  function update<K extends keyof OfficeLocationInput>(key: K, value: OfficeLocationInput[K]) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  function useCurrentLocation() {
    if (!("geolocation" in navigator)) return;
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        update("latitude", Number(pos.coords.latitude.toFixed(6)));
        update("longitude", Number(pos.coords.longitude.toFixed(6)));
        setLocating(false);
      },
      () => setLocating(false)
    );
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(false);

    const parsed = officeLocationSchema.safeParse(form);
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Data tidak valid");
      return;
    }

    setLoading(true);
    try {
      const result = await upsertOfficeLocation(parsed.data);
      if (!result.success) {
        setError(result.error ?? "Gagal menyimpan pengaturan");
        return;
      }
      setSuccess(true);
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="card space-y-4 p-5">
      <div className="flex items-center justify-between">
        <h3 className="font-display text-base font-semibold text-ink-900">Lokasi &amp; Radius Kantor</h3>
        <button type="button" onClick={useCurrentLocation} disabled={locating} className="btn-secondary !py-1.5 text-xs">
          {locating ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <LocateFixed className="h-3.5 w-3.5" />}
          Gunakan lokasi saat ini
        </button>
      </div>

      {success && (
        <div className="rounded-lg bg-status-successBg px-3.5 py-2.5 text-sm text-status-success">
          Pengaturan lokasi kantor berhasil disimpan.
        </div>
      )}
      {error && (
        <div className="rounded-lg bg-status-dangerBg px-3.5 py-2.5 text-sm text-status-danger">{error}</div>
      )}

      <div>
        <label className="label">Nama Lokasi</label>
        <input className="input" value={form.name} onChange={(e) => update("name", e.target.value)} required />
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label className="label">Latitude</label>
          <input
            type="number"
            step="any"
            className="input"
            value={form.latitude}
            onChange={(e) => update("latitude", Number(e.target.value))}
            required
          />
        </div>
        <div>
          <label className="label">Longitude</label>
          <input
            type="number"
            step="any"
            className="input"
            value={form.longitude}
            onChange={(e) => update("longitude", Number(e.target.value))}
            required
          />
        </div>
      </div>

      <div>
        <label className="label">Radius (meter)</label>
        <input
          type="number"
          className="input max-w-[10rem]"
          value={form.radius_meters}
          onChange={(e) => update("radius_meters", Number(e.target.value))}
          min={10}
          max={5000}
          required
        />
        <p className="mt-1.5 text-xs text-ink-300">
          Karyawan hanya dapat check-in/out dalam radius ini dari titik koordinat di atas.
        </p>
      </div>

      <div className="flex justify-end">
        <button type="submit" disabled={loading} className="btn-primary">
          {loading && <Loader2 className="h-4 w-4 animate-spin" />}
          Simpan Pengaturan
        </button>
      </div>
    </form>
  );
}
