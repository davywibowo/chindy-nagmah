import { Skeleton, StatCardsSkeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <div className="space-y-6">
      <div className="mx-auto max-w-sm md:mx-0">
        <div className="overflow-hidden rounded-card bg-brand-900 p-6">
          <Skeleton className="h-4 w-24 bg-white/10" />
          <Skeleton className="mt-2 h-6 w-32 bg-white/10" />
          <Skeleton className="mt-5 h-12 w-full bg-white/10" />
          <Skeleton className="mt-4 h-12 w-full bg-white/10" />
        </div>
      </div>
      <StatCardsSkeleton count={3} />
    </div>
  );
}
