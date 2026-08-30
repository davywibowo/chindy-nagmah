import { getActiveOfficeLocation } from "@/services/office-location";
import { OfficeLocationForm } from "@/components/settings/office-location-form";

export default async function AdminSettingsPage() {
  const office = await getActiveOfficeLocation();

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-xl font-semibold text-ink-900">Pengaturan Sistem</h2>
        <p className="text-sm text-ink-500">Konfigurasi lokasi kantor untuk validasi absensi.</p>
      </div>

      <div className="max-w-xl">
        <OfficeLocationForm office={office} />
      </div>
    </div>
  );
}
