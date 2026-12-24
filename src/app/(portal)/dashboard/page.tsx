import Form from "next/form";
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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SahLoader } from "@/components/common/sah-loader";
import { DashboardCharts } from "@/features/reports/components/dashboard-charts";
import { FigureTiles } from "@/features/reports/components/figure-tiles";
import { RangePicker } from "@/features/reports/components/range-picker";
import { TechnicianTable } from "@/features/reports/components/technician-table";
import { nowFigures, rangeFigures } from "@/features/reports/figures";
import { parseDashboardQuery, periodWords, presetHref, type DashboardQuery } from "@/features/reports/query";
import { MAX_RANGE_DAYS, describeRange, formatYmd } from "@/features/reports/range";
import { apiGet } from "@/lib/api";
import { isApiError } from "@/lib/api-error";
import { formatTime, todayInIndia } from "@/lib/format";
import { getMeta } from "@/lib/meta";
import { cappedNote, isCapped, nameMatches } from "@/lib/paging";
import { firstParam, optionalText } from "@/lib/query-params";
import { requireStaff } from "@/lib/session";
import type { Meta, ReportSummary, TechnicianReportList } from "@/types/api";

export const metadata: Metadata = { title: "Dashboard" };

/** One summary call per page view, though two sections show parts of it. */
const loadSummary = cache((from: string, to: string) => apiGet<ReportSummary>("/reports/summary", { from, to }));

const failure = (error: unknown): string => (isApiError(error) ? error.message : "Something went wrong. Please try again.");

export default async function DashboardPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireStaff();
  const params = await searchParams;
  const query = parseDashboardQuery(params, todayInIndia(new Date()));
  // Part of a name, to narrow the technicians table (the API cuts a long list at its cap).
  const technicianSearch = optionalText(80).parse(firstParam(params["tq"]));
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
        <TechnicianSearch query={query} search={technicianSearch} />
        <Suspense key={`${rangeKey}:${technicianSearch ?? ""}`} fallback={<TableSkeleton label="Loading technicians" />}>
          <TechniciansSection query={query} meta={meta} search={technicianSearch} />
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
      {/* Counts, then money: with Refunded and Net received there are six tiles, so three to a row keeps the money together. */}
      <FigureTiles figures={rangeFigures(summary, periodWords(query))} columns={summary.refundedPaise === undefined && summary.netReceivedPaise === undefined ? 4 : 3} />
      <DashboardCharts days={summary.days} />
    </div>
  );
}

/** A GET form beside the table: the dates stay, the name narrows. Plain HTML, so it works before any script loads. */
function TechnicianSearch({ query, search }: { query: DashboardQuery; search: string | undefined }) {
  return (
    <Form key={JSON.stringify([query, search])} action="/dashboard" role="search" aria-label="Find a technician" className="flex flex-wrap items-end gap-3">
      {query.preset ? (
        <input type="hidden" name="range" value={query.preset} />
      ) : (
        <>
          <input type="hidden" name="from" value={query.range.from} />
          <input type="hidden" name="to" value={query.range.to} />
        </>
      )}
      <div className="w-64 space-y-1.5">
        <Label htmlFor="dashboard-technician-search">Find a technician</Label>
        <Input id="dashboard-technician-search" name="tq" type="search" defaultValue={search ?? ""} placeholder="Part of a name" maxLength={80} />
      </div>
      <Button type="submit" variant="outline">
        Search
      </Button>
      {search ? (
        <Button asChild variant="ghost">
          <Link href={presetOrDatesHref(query)}>Clear</Link>
        </Button>
      ) : null}
    </Form>
  );
}

const presetOrDatesHref = (query: DashboardQuery): string =>
  query.preset ? presetHref(query.preset) : `/dashboard?from=${query.range.from}&to=${query.range.to}`;

async function TechniciansSection({ query, meta, search }: { query: DashboardQuery; meta: Meta; search: string | undefined }) {
  let list: TechnicianReportList;
  try {
    list = await apiGet<TechnicianReportList>("/reports/technicians", { from: query.range.from, to: query.range.to, q: search });
  } catch (error) {
    unstable_rethrow(error);
    return <ErrorState message={failure(error)} />;
  }

  // An API that doesn't know `q` yet sends everyone: keep only the matches, so the table is what was asked for.
  const items = search ? list.items.filter((item) => nameMatches(item.technician.name, search)) : list.items;

  if (items.length === 0 && search) {
    return <EmptyState title="No technician matches" description="Check the spelling, or search for part of the name." />;
  }
  if (items.length === 0) {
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
      <TechnicianTable items={items} meta={meta} />
      {isCapped(list) ? (
        <p role="status" className="text-sm text-muted-foreground">
          {cappedNote(items.length, "technicians")}
        </p>
      ) : null}
    </>
  );
}

function TilesSkeleton({ count }: { count: 3 | 4 }) {
  return <SahLoader label="Loading the figures…" size={count === 4 ? 96 : 80} className="min-h-36" />;
}

/** One loader where the figures and the two charts will be. */
function RangeSkeleton() {
  return <SahLoader label="Loading the figures and charts…" size={120} className="min-h-96" />;
}
