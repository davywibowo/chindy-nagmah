import { Skeleton, TableSkeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <div className="space-y-6">
      <Skeleton className="h-12 w-full" />
      <TableSkeleton columns={6} rows={8} />
    </div>
  );
}
