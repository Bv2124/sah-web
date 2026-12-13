import type { ReactNode } from "react";
import { TriangleAlert } from "lucide-react";
import { RetryButton } from "./retry-button";

/**
 * "Something went wrong" in plain words, with a way to try again. Used inside pages (a failed table) and by error
 * boundaries. Without an `action` it offers "Try again" (re-reads the page's data); pass `action={null}` for none.
 */
export function ErrorState({
  title = "We couldn't load this",
  message,
  action = <RetryButton />,
}: {
  title?: string;
  message: string;
  action?: ReactNode;
}) {
  return (
    <div role="alert" className="flex flex-col items-center gap-3 rounded-xl border border-destructive/40 bg-card px-6 py-12 text-center">
      <TriangleAlert aria-hidden className="size-8 text-destructive" />
      <div className="space-y-1">
        <p className="font-medium">{title}</p>
        <p className="max-w-sm text-sm text-muted-foreground">{message}</p>
      </div>
      {action}
    </div>
  );
}
