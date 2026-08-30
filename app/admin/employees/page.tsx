import { createClient } from "@/lib/supabase/server";
import Link from "next/link";
import { Upload } from "lucide-react";
import { CreateEmployeeForm } from "@/components/employees/create-employee-form";
import { EmployeeListFilters } from "@/components/employees/employee-list-filters";
import { EmployeeListTable } from "@/components/employees/employee-list-table";
import { getEmployeeList } from "@/services/employees";
import type { EmploymentStatus } from "@/types/database";

const PAGE_SIZE = 20;

export default async function AdminEmployeesPage({
  searchParams,
}: {
  searchParams: { search?: string; status?: string; page?: string };
}) {
  const supabase = createClient();
  const page = Number(searchParams.page ?? "1") || 1;

  const [{ rows, total }, { data: departments }, { data: positions }] = await Promise.all([
    getEmployeeList({
      search: searchParams.search,
      status: (searchParams.status as EmploymentStatus) || "",
      page,
      pageSize: PAGE_SIZE,
    }),
    supabase.from("departments").select("id, name").order("name"),
    supabase.from("positions").select("id, title").order("title"),
  ]);

  const departmentOptions = (departments ?? []).map((d) => ({ id: d.id, label: d.name }));
  const positionOptions = (positions ?? []).map((p) => ({ id: p.id, label: p.title }));

  const queryString = new URLSearchParams({
    ...(searchParams.search && { search: searchParams.search }),
    ...(searchParams.status && { status: searchParams.status }),
  }).toString();

  return (
    <div className="space-y-6">
      <div className="flex flex-col items-start justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h2 className="font-display text-xl font-semibold text-ink-900">Manajemen Karyawan</h2>
          <p className="text-sm text-ink-500">{total} karyawan terdaftar.</p>
        </div>
        <div className="flex gap-3">
          <Link href="/admin/employees/import" className="btn-secondary">
            <Upload className="h-4 w-4" /> Import Excel
          </Link>
          <CreateEmployeeForm departments={departmentOptions} positions={positionOptions} canCreateAdmin />
        </div>
      </div>

      <EmployeeListFilters />

      <EmployeeListTable
        rows={rows}
        total={total}
        page={page}
        pageSize={PAGE_SIZE}
        basePath="/admin/employees"
        queryString={queryString}
        departments={departmentOptions}
        positions={positionOptions}
        currentUserRole="admin"
      />
    </div>
  );
}
