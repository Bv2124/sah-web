import type { Metadata } from "next";
import { redirect, unstable_rethrow } from "next/navigation";
import { CursorPager } from "@/components/common/cursor-pager";
import { EmptyState } from "@/components/common/empty-state";
import { ErrorState } from "@/components/common/error-state";
import { LinkTabs } from "@/components/common/link-tabs";
import { PageHeader } from "@/components/common/page-header";
import { StatusBadge } from "@/components/common/status-badge";
import { paymentStatusTone, serviceStatusTone, toneFor } from "@/components/common/status-tones";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCaption, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { apiGet } from "@/lib/api";
import { isApiError } from "@/lib/api-error";
import { formatRange, formatRupees } from "@/lib/format";
import { labelOf } from "@/lib/labels";
import { getMeta } from "@/lib/meta";
import { STAFF_HOME, isStaff } from "@/lib/roles";
import { requireUser } from "@/lib/session";
import { withParams } from "@/lib/url";
import type { Meta, ServiceListPage, User } from "@/types/api";
import { parseMyServicesQuery } from "./query";

export const metadata: Metadata = { title: "My services" };

const PAGE_SIZE = 20;

export default async function MyServicesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const user = await requireUser();
  if (isStaff(user.role)) redirect(STAFF_HOME); // staff use the full portal
  const query = parseMyServicesQuery(await searchParams);

  const tabs = [
    { label: "Upcoming", scope: "upcoming" },
    { label: "Past", scope: "past" },
  ] as const;

  return (
    <>
      <PageHeader
        title="My services"
        description="The services you are part of. This page is for reading only – use the S@H app to make changes."
      />
      <LinkTabs
        label="Which services"
        tabs={tabs.map((tab) => ({
          label: tab.label,
          href: withParams("/my", { scope: tab.scope === "upcoming" ? null : tab.scope }),
          current: query.scope === tab.scope,
        }))}
      />
      <Results user={user} scope={query.scope} cursor={query.cursor} />
    </>
  );
}

async function Results({ user, scope, cursor }: { user: User; scope: "upcoming" | "past"; cursor: string | undefined }) {
  let meta: Meta;
  let page: ServiceListPage;
  try {
    [meta, page] = await Promise.all([getMeta(), apiGet<ServiceListPage>("/services", { scope, cursor, limit: PAGE_SIZE })]);
  } catch (error) {
    unstable_rethrow(error); // a redirect to the sign-in page (the session ended) must not be shown as "something went wrong"
    return <ErrorState message={isApiError(error) ? error.message : "Something went wrong. Please try again."} />;
  }

  if (page.items.length === 0) {
    return (
      <EmptyState
        title={scope === "upcoming" ? "No upcoming services" : "No past services"}
        description={
          scope === "upcoming" ? "When a service is booked for you, it will appear here." : "Finished and cancelled services will appear here."
        }
      />
    );
  }

  const isClient = user.role === "CLIENT";
  return (
    <>
      <div className="overflow-x-auto rounded-xl border bg-card">
        <Table>
          <TableCaption className="sr-only">My services</TableCaption>
          <TableHeader>
            <TableRow>
              <TableHead>Service</TableHead>
              <TableHead>When</TableHead>
              <TableHead>Where</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>{isClient ? "Technician" : "Client"}</TableHead>
              {isClient ? <TableHead>Payment</TableHead> : null}
            </TableRow>
          </TableHeader>
          <TableBody>
            {page.items.map((service) => (
              <TableRow key={service.id}>
                <TableCell>
                  <div className="font-medium">{labelOf(meta.serviceTypes, service.type)}</div>
                  <div className="text-sm text-muted-foreground">{service.code}</div>
                  {service.isSample ? <Badge variant="secondary">Sample service</Badge> : null}
                </TableCell>
                <TableCell className="whitespace-nowrap">
                  {formatRange(service.startAt, service.endAt)}
                  {service.overnight ? <div className="text-sm text-muted-foreground">Overnight</div> : null}
                </TableCell>
                <TableCell className="max-w-64 truncate" title={service.address}>
                  {service.address}
                </TableCell>
                <TableCell>
                  <StatusBadge label={labelOf(meta.serviceStatuses, service.status)} tone={toneFor(serviceStatusTone, service.status)} />
                </TableCell>
                <TableCell>{isClient ? (service.primary?.name ?? "Not assigned yet") : service.client.name}</TableCell>
                {isClient ? (
                  <TableCell>
                    {service.amountPaise !== null ? <div>{formatRupees(service.amountPaise)}</div> : null}
                    {service.paymentStatus ? (
                      <StatusBadge
                        label={labelOf(meta.paymentStatuses, service.paymentStatus)}
                        tone={toneFor(paymentStatusTone, service.paymentStatus)}
                      />
                    ) : null}
                  </TableCell>
                ) : null}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      <CursorPager
        firstHref={cursor ? withParams("/my", { scope: scope === "upcoming" ? null : scope }) : null}
        nextHref={page.nextCursor ? withParams("/my", { scope: scope === "upcoming" ? null : scope, cursor: page.nextCursor }) : null}
      />
    </>
  );
}
