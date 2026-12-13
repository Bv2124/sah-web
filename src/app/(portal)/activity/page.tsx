import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { unstable_rethrow } from "next/navigation";
import { X } from "lucide-react";
import { CursorPager } from "@/components/common/cursor-pager";
import { EmptyState } from "@/components/common/empty-state";
import { ErrorState } from "@/components/common/error-state";
import { PageHeader } from "@/components/common/page-header";
import { TableSkeleton } from "@/components/common/table-skeleton";
import { Button } from "@/components/ui/button";
import { DownloadMenu } from "@/features/downloads/components/download-menu";
import { ActivityFilters } from "@/features/activity/components/activity-filters";
import { ActivityTable } from "@/features/activity/components/activity-table";
import { apiQueryFor, isFiltered, linkedFilters, listParams, parseActivityQuery, type ActivityQuery } from "@/features/activity/query";
import { apiGet } from "@/lib/api";
import { isApiError } from "@/lib/api-error";
import { getMeta } from "@/lib/meta";
import { requireStaff } from "@/lib/session";
import { withParams } from "@/lib/url";
import type { AuditItem, Meta, Page } from "@/types/api";

export const metadata: Metadata = { title: "Activity" };

const PAGE_SIZE = 25;

export default async function ActivityPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireStaff();
  const meta = await getMeta();
  const query = parseActivityQuery(await searchParams, meta);

  return (
    <>
      <PageHeader
        title="Activity"
        description="Who did what, and when: sign-ins, bookings, assignments, payments and every other change, newest first."
        actions={<DownloadMenu list="activity" />}
      />
      <ActivityFilters query={query} meta={meta} />
      <Suspense key={JSON.stringify(query)} fallback={<TableSkeleton label="Loading activity" />}>
        <Results query={query} meta={meta} />
      </Suspense>
    </>
  );
}

async function Results({ query, meta }: { query: ActivityQuery; meta: Meta }) {
  let page: Page<AuditItem>;
  try {
    page = await apiGet<Page<AuditItem>>("/audit", apiQueryFor(query, PAGE_SIZE));
  } catch (error) {
    unstable_rethrow(error); // Next's own redirect (signed out) must not be shown as a failure
    return <ErrorState message={isApiError(error) ? error.message : "Something went wrong. Please try again."} />;
  }

  const linked = linkedFilters(query, page.items);
  const filters = listParams(query);
  return (
    <>
      {linked.length > 0 ? (
        <ul aria-label="Also narrowed to" className="mb-4 flex flex-wrap gap-2">
          {linked.map((filter) => (
            <li key={filter.text} className="flex items-center gap-1 rounded-full border bg-card py-1 pr-1 pl-3 text-sm">
              {filter.text}
              <Button asChild variant="ghost" size="sm" className="h-7 rounded-full px-2">
                <Link href={filter.clearHref}>
                  <X aria-hidden />
                  {filter.clearLabel}
                </Link>
              </Button>
            </li>
          ))}
        </ul>
      ) : null}
      {page.items.length === 0 ? (
        isFiltered(query) ? (
          <EmptyState title="Nothing matches" description="Try other choices, or clear the filters." />
        ) : (
          <EmptyState title="No activity yet" description="Sign-ins, bookings and every change made in S@H are listed here as they happen." />
        )
      ) : (
        <>
          <ActivityTable items={page.items} meta={meta} />
          <CursorPager
            firstHref={query.cursor ? withParams("/activity", filters) : null}
            nextHref={page.nextCursor ? withParams("/activity", { ...filters, cursor: page.nextCursor }) : null}
          />
        </>
      )}
    </>
  );
}
