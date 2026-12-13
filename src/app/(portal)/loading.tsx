import { Skeleton } from "@/components/ui/skeleton";

/** Shown while a portal page loads its data (it is also the boundary that lets pages read the signed-in person). */
export default function Loading() {
  return (
    <div role="status" aria-label="Loading" className="space-y-6">
      <div className="space-y-2">
        <Skeleton className="h-8 w-56" />
        <Skeleton className="h-4 w-80 max-w-full" />
      </div>
      <Skeleton className="h-64 w-full" />
    </div>
  );
}
