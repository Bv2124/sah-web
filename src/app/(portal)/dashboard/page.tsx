import { Suspense, cache } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { unstable_rethrow } from "next/navigation";
import { EmptyState } from "@/components/common/empty-state";
import { ErrorState } from "@/components/common/error-state";
import { PageHeader } from "@/components/common/page-header";
import { TableSkeleton } from "@/components/common/table-skeleton";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { DashboardCharts } from "@/features/reports/components/dashboard-charts";
import { FigureTiles } from "@/features/reports/components/figure-tiles";
import { RangePicker } from "@/features/reports/components/range-picker";
import { TechnicianTable } from "@/features/reports/components/technician-table";
import { nowFigures, rangeFigures } from "@/features/reports/figures";
import { parseDashboardQuery, periodWords, type DashboardQuery } from "@/features/reports/query";
import { MAX_RANGE_DAYS, describeRange, formatYmd } from "@/features/reports/range";
import { apiGet } from "@/lib/api";
import { isApiError } from "@/lib/api-error";
import { formatTime, todayInIndia } from "@/lib/format";
import { getMeta } from "@/lib/meta";
import { requireStaff } from "@/lib/session";
import type { Meta, ReportSummary, TechnicianReportList } from "@/types/api";

export const metadata: Metadata = { title: "Dashboard" };

/** One summary call per page view, though two sections show parts of it. */
const loadSummary = cache((from: string, to: string) => apiGet<ReportSummary>("/reports/summary", { from, to }));

const failure = (error: unknown): string => (isApiError(error) ? error.message : "Something went wrong. Please try again.");

export default async function DashboardPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireStaff();
  const query = parseDashboardQuery(await searchParams, todayInIndia(new Date()));
  const meta = await getMeta();
  const rangeKey = `${query.range.from}:${query.range.to}`;

  return (
    <>
      <PageHeader title="Dashboard" description="What is happening now, how the chosen dates went, and how each technician is getting on." />

      <section aria-labelledby="now-heading" className="mb-8 space-y-3">
        <h2 id="now-heading" className="text-lg font-semibold">
          Right now
        </h2>
        <Suspense fallback={<TilesSkeleton count={3} />}>
          <NowSection query={query} />
        </Suspense>
      </section>

      {/* The dates below change everything after this point – not "Right now" above. */}
      <RangePicker query={query} />
      {query.shortened ? (
        <Alert role="status" className="mb-4">
          <AlertDescription>
            The dashboard shows up to {MAX_RANGE_DAYS} days at a time, so this range ends on {formatYmd(query.range.to, "d MMM yyyy")}.
          </AlertDescription>
        </Alert>
      ) : null}

      <section aria-labelledby="range-heading" className="space-y-3">
        <h2 id="range-heading" className="text-lg font-semibold">
          {describeRange(query.range)}
        </h2>
        <Suspense key={rangeKey} fallback={<RangeSkeleton />}>
          <RangeSection query={query} />
        </Suspense>
      </section>

      <section aria-labelledby="technicians-heading" className="mt-8 space-y-3">
        <h2 id="technicians-heading" className="text-lg font-semibold">
          Technicians
        </h2>
        <Suspense key={rangeKey} fallback={<TableSkeleton label="Loading technicians" />}>
          <TechniciansSection query={query} meta={meta} />
        </Suspense>
      </section>
    </>
  );
}

async function NowSection({ query }: { query: DashboardQuery }) {
  let summary: ReportSummary;
  try {
    summary = await loadSummary(query.range.from, query.range.to);
  } catch (error) {
    unstable_rethrow(error); // Next's own redirect (signed out) must not be shown as a failure
    return <ErrorState message={failure(error)} />;
  }
  return (
    <>
      <p className="text-sm text-muted-foreground">As of {formatTime(summary.generatedAt)}, whatever dates are chosen below.</p>
      <FigureTiles figures={nowFigures(summary)} columns={3} />
    </>
  );
}

async function RangeSection({ query }: { query: DashboardQuery }) {
  let summary: ReportSummary;
  try {
    summary = await loadSummary(query.range.from, query.range.to);
  } catch (error) {
    unstable_rethrow(error);
    return <ErrorState message={failure(error)} />;
  }
  return (
    <div className="space-y-6">
      <FigureTiles figures={rangeFigures(summary, periodWords(query))} columns={4} />
      <DashboardCharts days={summary.days} />
    </div>
  );
}

async function TechniciansSection({ query, meta }: { query: DashboardQuery; meta: Meta }) {
  let list: TechnicianReportList;
  try {
    list = await apiGet<TechnicianReportList>("/reports/technicians", { from: query.range.from, to: query.range.to });
  } catch (error) {
    unstable_rethrow(error);
    return <ErrorState message={failure(error)} />;
  }

  if (list.items.length === 0) {
    return (
      <EmptyState
        title="No technicians yet"
        description="Technicians appear here once they have an account."
        action={
          <Button asChild variant="outline">
            <Link href="/people/new">Add a person</Link>
          </Button>
        }
      />
    );
  }
  return (
    <>
      <p className="max-w-prose text-sm text-muted-foreground">
        Assigned, completed, on-time starts and ratings count the services each technician leads {periodWords(query)}. On time means started no
        more than {list.onTimeGraceMinutes} minutes after the booked start.
      </p>
      <TechnicianTable items={list.items} meta={meta} />
    </>
  );
}

function TilesSkeleton({ count }: { count: 3 | 4 }) {
  return (
    <div role="status" aria-label="Loading the figures" className={count === 4 ? "grid gap-4 sm:grid-cols-2 xl:grid-cols-4" : "grid gap-4 sm:grid-cols-2 xl:grid-cols-3"}>
      {Array.from({ length: count }, (_, index) => (
        <Skeleton key={index} className="h-36 rounded-xl" />
      ))}
    </div>
  );
}

/** The same shapes as the figures and the two charts, so nothing jumps when they arrive. */
function RangeSkeleton() {
  return (
    <div className="space-y-6">
      <TilesSkeleton count={4} />
      <div className="grid gap-6 xl:grid-cols-2">
        <Skeleton className="h-[440px] rounded-xl" />
        <Skeleton className="h-[440px] rounded-xl" />
      </div>
    </div>
  );
}
