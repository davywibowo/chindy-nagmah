import { getLeaveRequestsForReview } from "@/services/leave";
import { LeaveReviewFilters } from "@/components/leave/leave-review-filters";
import { LeaveReviewTable } from "@/components/leave/leave-review-table";
import type { LeaveRequestStatus } from "@/types";

const PAGE_SIZE = 20;

export default async function AdminLeavePage({
  searchParams,
}: {
  searchParams: { name?: string; status?: string; page?: string };
}) {
  const page = Number(searchParams.page ?? "1") || 1;

  const { rows, total } = await getLeaveRequestsForReview({
    employeeName: searchParams.name,
    status: (searchParams.status as LeaveRequestStatus) || "",
    page,
    pageSize: PAGE_SIZE,
  });

  const queryString = new URLSearchParams({
    ...(searchParams.name && { name: searchParams.name }),
    ...(searchParams.status && { status: searchParams.status }),
  }).toString();

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-xl font-semibold text-ink-900">Cuti</h2>
        <p className="text-sm text-ink-500">Kelola seluruh pengajuan cuti karyawan (akses setara HRD).</p>
      </div>

      <LeaveReviewFilters />

      <LeaveReviewTable
        rows={rows}
        total={total}
        page={page}
        pageSize={PAGE_SIZE}
        basePath="/admin/leave"
        queryString={queryString}
      />
    </div>
  );
}
