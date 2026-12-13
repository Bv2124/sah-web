import { Suspense } from "react";
import type { Metadata } from "next";
import { unstable_rethrow } from "next/navigation";
import { CursorPager } from "@/components/common/cursor-pager";
import { EmptyState } from "@/components/common/empty-state";
import { ErrorState } from "@/components/common/error-state";
import { LinkTabs } from "@/components/common/link-tabs";
import { PageHeader } from "@/components/common/page-header";
import { TableSkeleton } from "@/components/common/table-skeleton";
import { DownloadMenu } from "@/features/downloads/components/download-menu";
import { PaymentsFilters } from "@/features/payments/components/payments-filters";
import { PaymentsTable, PayoutsTable } from "@/features/payments/components/payments-table";
import { PAYMENT_VIEWS, apiQueryFor, isFiltered, listParams, parsePaymentsQuery, type PaymentsQuery } from "@/features/payments/query";
import { apiGet } from "@/lib/api";
import { isApiError } from "@/lib/api-error";
import { getMeta } from "@/lib/meta";
import { requireStaff } from "@/lib/session";
import { withParams } from "@/lib/url";
import type { Meta, Page, PaymentItem, PayoutItem } from "@/types/api";

export const metadata: Metadata = { title: "Payments" };

const PAGE_SIZE = 20;

export default async function PaymentsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireStaff();
  const meta = await getMeta();
  const params = await searchParams;
  const query = parsePaymentsQuery(params, meta);

  return (
    <>
      <PageHeader
        title="Payments"
        description="What clients have paid, and what technicians are owed. Record cash, refunds and payouts here once they have happened – S@H doesn’t move money itself."
        actions={
          // The file holds the list shown below – payments or payouts, with its filters – across all its pages.
          <DownloadMenu list="payments" />
        }
      />
      <LinkTabs
        label="Which list"
        tabs={PAYMENT_VIEWS.map((view) => ({
          label: view.label,
          href: withParams("/payments", { view: view.key === "payments" ? null : view.key }),
          current: view.key === query.view,
        }))}
      />
      <PaymentsFilters query={query} meta={meta} />
      <Suspense key={JSON.stringify(query)} fallback={<TableSkeleton label={query.view === "payments" ? "Loading payments" : "Loading payouts"} />}>
        <Results query={query} meta={meta} />
      </Suspense>
    </>
  );
}

type Loaded = { view: "payments"; page: Page<PaymentItem> } | { view: "payouts"; page: Page<PayoutItem> };

async function Results({ query, meta }: { query: PaymentsQuery; meta: Meta }) {
  const params = apiQueryFor(query, PAGE_SIZE);
  let loaded: Loaded;
  try {
    loaded =
      query.view === "payments"
        ? { view: "payments", page: await apiGet<Page<PaymentItem>>("/payments", params) }
        : { view: "payouts", page: await apiGet<Page<PayoutItem>>("/payouts", params) };
  } catch (error) {
    unstable_rethrow(error);
    return <ErrorState message={isApiError(error) ? error.message : "Something went wrong. Please try again."} />;
  }

  const payments = loaded.view === "payments";
  if (loaded.page.items.length === 0) {
    return isFiltered(query) ? (
      <EmptyState title="Nothing matches" description="Try a different search, or clear the filters." />
    ) : (
      <EmptyState
        title={payments ? "No payments yet" : "No payouts yet"}
        description={payments ? "A payment is made for every booked service." : "A payout is made for the technician when a service is completed."}
      />
    );
  }

  const { nextCursor } = loaded.page;
  return (
    <>
      {loaded.view === "payments" ? <PaymentsTable items={loaded.page.items} meta={meta} /> : <PayoutsTable items={loaded.page.items} meta={meta} />}
      <CursorPager
        firstHref={query.cursor ? withParams("/payments", listParams(query)) : null}
        nextHref={nextCursor ? withParams("/payments", { ...listParams(query), cursor: nextCursor }) : null}
      />
    </>
  );
}
