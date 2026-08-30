import { CardSkeleton, StatCardsSkeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <div className="space-y-6">
      <CardSkeleton lines={1} />
      <StatCardsSkeleton count={5} />
    </div>
  );
}
