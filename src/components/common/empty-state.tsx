import type { ReactNode } from "react";
import { Illustration, type ArtName } from "@/components/brand/illustration";

/**
 * "Nothing here yet" – used by every table and list, so empty always looks (and reads) the same. A calm picture,
 * a short headline and one line of help; pass `art` to pick a different picture (`check` for "all done").
 */
export function EmptyState({
  title,
  description,
  action,
  art = "armchair",
}: {
  title: string;
  description?: string;
  action?: ReactNode;
  art?: ArtName;
}) {
  return (
    <div className="flex flex-col items-center gap-4 rounded-xl border border-dashed bg-card px-6 py-10 text-center">
      <Illustration name={art} size={150} />
      <div className="space-y-1">
        <p className="font-serif text-lg font-semibold">{title}</p>
        {description ? <p className="max-w-sm text-sm text-muted-foreground">{description}</p> : null}
      </div>
      {action}
    </div>
  );
}
