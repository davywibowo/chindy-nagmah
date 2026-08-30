"use client";

import { useState } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { StatusBadge } from "@/components/ui/status-badge";
import { formatDate, cn } from "@/lib/utils";
import { EditEmployeeForm } from "@/components/employees/edit-employee-form";
import { DeactivateEmployeeButton } from "@/components/employees/deactivate-employee-button";
import { ResignEmployeeForm } from "@/components/employees/resign-employee-form";
import type { EmployeeListRow } from "@/services/employees";

interface Option {
  id: string;
  label: string;
}

interface EmployeeListTableProps {
  rows: EmployeeListRow[];
  total: number;
  page: number;
  pageSize: number;
  basePath: string;
  queryString: string;
  departments: Option[];
  positions: Option[];
  /** HRD shouldn't see Edit/Deactivate on Admin rows — matches the same
   * server-side restriction in services/employees.ts. */
  currentUserRole: "admin" | "hrd";
}

export function EmployeeListTable({
  rows,
  total,
  page,
  pageSize,
  basePath,
  queryString,
  departments,
  positions,
  currentUserRole,
}: EmployeeListTableProps) {
  const [editing, setEditing] = useState<EmployeeListRow | null>(null);
  const [resigning, setResigning] = useState<EmployeeListRow | null>(null);
  const totalPages = Math.max(Math.ceil(total / pageSize), 1);

  function pageHref(p: number) {
    const params = new URLSearchParams(queryString);
    params.set("page", String(p));
    return `${basePath}?${params.toString()}`;
  }

  return (
    <>
      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] text-left text-sm">
            <thead className="border-b border-surface-border bg-surface-muted text-ink-500">
              <tr>
                <th className="px-4 py-3 font-medium">Employee ID</th>
                <th className="px-4 py-3 font-medium">Nama</th>
                <th className="px-4 py-3 font-medium">Email</th>
                <th className="px-4 py-3 font-medium">Departemen</th>
                <th className="px-4 py-3 font-medium">Jabatan</th>
                <th className="px-4 py-3 font-medium">Role</th>
                <th className="px-4 py-3 font-medium">Tgl Masuk</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-surface-border">
              {rows.length === 0 && (
                <tr>
                  <td colSpan={9} className="px-4 py-10 text-center text-ink-300">
                    Tidak ada data karyawan untuk filter ini.
                  </td>
                </tr>
              )}
              {rows.map((row) => {
                const canManage = currentUserRole === "admin" || row.role !== "admin";
                return (
                  <tr key={row.id}>
                    <td className="whitespace-nowrap px-4 py-3 font-mono text-xs text-ink-700">
                      {row.employeeCode}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 font-medium text-ink-900">{row.fullName}</td>
                    <td className="whitespace-nowrap px-4 py-3 text-ink-500">{row.email}</td>
                    <td className="whitespace-nowrap px-4 py-3 text-ink-500">{row.departmentName ?? "—"}</td>
                    <td className="whitespace-nowrap px-4 py-3 text-ink-500">{row.positionName ?? "—"}</td>
                    <td className="whitespace-nowrap px-4 py-3 capitalize text-ink-500">{row.role}</td>
                    <td className="whitespace-nowrap px-4 py-3 text-ink-500">{formatDate(row.hireDate)}</td>
                    <td className="whitespace-nowrap px-4 py-3">
                      <StatusBadge status={row.employmentStatus} />
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">
                      {canManage && row.employmentStatus === "active" && (
                        <div className="flex items-center gap-3">
                          <button
                            onClick={() => setEditing(row)}
                            className="text-xs font-medium text-accent-600 hover:underline"
                          >
                            Edit
                          </button>
                          <DeactivateEmployeeButton
                            employeeId={row.id}
                            profileId={row.profileId}
                            employeeName={row.fullName}
                          />
                          <button
                            onClick={() => setResigning(row)}
                            className="text-xs font-medium text-ink-500 hover:underline"
                          >
                            Resign
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <div className="flex items-center justify-between border-t border-surface-border px-4 py-3 text-sm text-ink-500">
          <span>
            Halaman {page} dari {totalPages} · {total} karyawan
          </span>
          <div className="flex gap-2">
            <Link
              href={pageHref(Math.max(page - 1, 1))}
              className={cn("btn-secondary !px-2.5 !py-1.5", page <= 1 && "pointer-events-none opacity-40")}
            >
              <ChevronLeft className="h-4 w-4" />
            </Link>
            <Link
              href={pageHref(Math.min(page + 1, totalPages))}
              className={cn(
                "btn-secondary !px-2.5 !py-1.5",
                page >= totalPages && "pointer-events-none opacity-40"
              )}
            >
              <ChevronRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </div>

      {editing && (
        <EditEmployeeForm
          employee={editing}
          departments={departments}
          positions={positions}
          onClose={() => setEditing(null)}
        />
      )}
      {resigning && (
        <ResignEmployeeForm
          employeeId={resigning.id}
          profileId={resigning.profileId}
          employeeName={resigning.fullName}
          onClose={() => setResigning(null)}
        />
      )}
    </>
  );
}
