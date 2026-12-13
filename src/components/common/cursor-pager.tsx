import Link from "next/link";
import { Button } from "@/components/ui/button";

/**
 * Paging for the API's cursor lists. A cursor only goes forward, so the controls are "Next page" and "Back to the
 * first page". Hrefs are passed in (built with `withParams`) so the filters in the address are kept.
 */
export function CursorPager({ firstHref, nextHref }: { firstHref: string | null; nextHref: string | null }) {
  if (!firstHref && !nextHref) return null;
  return (
    <nav aria-label="Pages" className="mt-4 flex items-center justify-between gap-3">
      {firstHref ? (
        <Button asChild variant="outline">
          <Link href={firstHref}>Back to the first page</Link>
        </Button>
      ) : (
        <span />
      )}
      {nextHref ? (
        <Button asChild variant="outline">
          <Link href={nextHref}>Next page</Link>
        </Button>
      ) : null}
    </nav>
  );
}
