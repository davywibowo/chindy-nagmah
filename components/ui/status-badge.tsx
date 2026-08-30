import { cn } from "@/lib/utils";

const STATUS_STYLES: Record<string, string> = {
  active: "badge-success",
  present: "badge-success",
  approved: "badge-success",
  published: "badge-success",
  finalized: "badge-info",
  pending: "badge-warning",
  late: "badge-warning",
  draft: "badge-neutral",
  inactive: "badge-neutral",
  cancelled: "badge-neutral",
  resigned: "badge-neutral",
  rejected: "badge-danger",
  absent: "badge-danger",
  leave: "badge-info",
  permission: "badge-info",
};

const STATUS_LABELS: Record<string, string> = {
  active: "Aktif",
  inactive: "Nonaktif",
  resigned: "Resign",
  present: "Hadir",
  late: "Terlambat",
  absent: "Tidak Hadir",
  leave: "Cuti",
  permission: "Izin",
  pending: "Menunggu",
  approved: "Disetujui",
  rejected: "Ditolak",
  cancelled: "Dibatalkan",
  draft: "Draft",
  finalized: "Finalized",
  published: "Published",
};

export function StatusBadge({ status }: { status: string }) {
  return (
    <span className={cn(STATUS_STYLES[status] ?? "badge-neutral")}>
      {STATUS_LABELS[status] ?? status}
    </span>
  );
}
