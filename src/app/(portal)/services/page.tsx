import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { unstable_rethrow } from "next/navigation";
import { Plus } from "lucide-react";
import { CursorPager } from "@/components/common/cursor-pager";
import { EmptyState } from "@/components/common/empty-state";
import { ErrorState } from "@/components/common/error-state";
import { LinkTabs } from "@/components/common/link-tabs";
import { PageHeader } from "@/components/common/page-header";
import { TableSkeleton } from "@/components/common/table-skeleton";
import { Button } from "@/components/ui/button";
import { SahLoader } from "@/components/common/sah-loader";
import { DownloadMenu } from "@/features/downloads/components/download-menu";
import { ServicesFilters } from "@/features/services/components/services-filters";
import { ServicesTable } from "@/features/services/components/services-table";
import { SERVICE_TABS, apiQueryFor, isFiltered, listParams, parseServicesQuery, type ServicesQuery } from "@/features/services/query";
import { apiGet } from "@/lib/api";
import { isApiError } from "@/lib/api-error";
import { labelOf } from "@/lib/labels";
import { getMeta } from "@/lib/meta";
import { requireStaff } from "@/lib/session";
import { withParams } from "@/lib/url";
import type { Meta, ServiceListPage } from "@/types/api";

export const metadata: Metadata = { title: "Services" };

const PAGE_SIZE = 20;

export default async function ServicesPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireStaff();
  const params = await searchParams;
  const query = parseServicesQuery(params);
  const meta = await getMeta();
  const filters = listParams(query);

  return (
    <>
      <PageHeader
        title="Services"
        description="Every booked visit. Open one to assign people, change its times, or record a payment – or tick several to change them together."
        actions={
          <>
            {/* The file holds every service this list shows (tab and filters), across all its pages. */}
            <DownloadMenu list="services" />
            <Button asChild>
              <Link href="/services/new">
                <Plus aria-hidden />
                New service
              </Link>
            </Button>
          </>
        }
      />
      <LinkTabs
        label="Which services"
        tabs={SERVICE_TABS.map((tab) => ({
          label: "label" in tab ? tab.label : labelOf(meta.serviceStatuses, tab.status),
          // Switching tabs keeps the filters and starts from the first page.
          href: withParams("/services", { ...filters, tab: tab.key === "upcoming" ? null : tab.key }),
          current: tab.key === query.tab,
        }))}
      />
      <Suspense fallback={<SahLoader size={48} label="Loading the filters…" showLabel={false} className="mb-4 h-16" />}>
        <ServicesFilters query={query} regions={meta.regions} />
      </Suspense>
      <Suspense key={JSON.stringify(query)} fallback={<TableSkeleton label="Loading services" />}>
        <Results query={query} meta={meta} />
      </Suspense>
    </>
  );
}

async function Results({ query, meta }: { query: ServicesQuery; meta: Meta }) {
  let page: ServiceListPage;
  try {
    page = await apiGet<ServiceListPage>("/services", apiQueryFor(query, PAGE_SIZE));
  } catch (error) {
    unstable_rethrow(error); // Next's own redirect (signed out) must not be shown as a failure
    return <ErrorState message={isApiError(error) ? error.message : "Something went wrong. Please try again."} />;
  }

  if (page.items.length === 0) {
    return isFiltered(query) ? (
      <EmptyState title="No services match" description="Try a different search, or clear the filters." />
    ) : (
      <EmptyState
        title="No services here"
        description="Services appear here once they are booked – by clients in the app, or by you."
        action={
          <Button asChild variant="outline">
            <Link href="/services/new">Book a service</Link>
          </Button>
        }
      />
    );
  }

  const filters = listParams(query);
  return (
    <>
      <ServicesTable
        items={page.items}
        meta={{
          serviceTypes: meta.serviceTypes,
          serviceStatuses: meta.serviceStatuses,
          paymentStatuses: meta.paymentStatuses,
          cancelReasons: meta.cancelReasons,
          bookingWindow: meta.bookingWindow,
        }}
      />
      <CursorPager
        firstHref={query.cursor ? withParams("/services", filters) : null}
        nextHref={page.nextCursor ? withParams("/services", { ...filters, cursor: page.nextCursor }) : null}
      />
    </>
  );
}
