import { SahLoader } from "@/components/common/sah-loader";

/** What a table or list shows while its rows load: the S@H loader in a card the size of a short table, so nothing jumps. */
export function TableSkeleton({ label = "Loading the list" }: { rows?: number; label?: string }) {
  return (
    <div className="flex min-h-72 items-center justify-center rounded-xl border bg-card p-4">
      <SahLoader label={`${label}…`} />
    </div>
  );
}
