import { getImportJobs } from "@/services/import";
import { EmployeeImportWizard } from "@/components/import/employee-import-wizard";

export default async function AdminEmployeeImportPage() {
  const jobs = await getImportJobs();

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-xl font-semibold text-ink-900">Import Karyawan</h2>
        <p className="text-sm text-ink-500">Buat banyak akun karyawan sekaligus dari file Excel.</p>
      </div>

      <EmployeeImportWizard initialJobs={jobs} />
    </div>
  );
}
