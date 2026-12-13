import { Skeleton } from "@/components/ui/skeleton";

/** The placeholder a table shows while its rows load (same shape, so nothing jumps when they arrive). */
export function TableSkeleton({ rows = 6, label = "Loading the list" }: { rows?: number; label?: string }) {
  return (
    <div role="status" aria-label={label} className="space-y-2 rounded-xl border bg-card p-4">
      <Skeleton className="h-5 w-1/3" />
      {Array.from({ length: rows }, (_, index) => (
        <Skeleton key={index} className="h-10 w-full" />
      ))}
    </div>
  );
}
