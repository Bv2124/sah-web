import Form from "next/form";
import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { unstable_rethrow } from "next/navigation";
import { CursorPager } from "@/components/common/cursor-pager";
import { EmptyState } from "@/components/common/empty-state";
import { ErrorState } from "@/components/common/error-state";
import { LinkTabs } from "@/components/common/link-tabs";
import { NativeSelect } from "@/components/common/native-select";
import { PageHeader } from "@/components/common/page-header";
import { StatusBadge } from "@/components/common/status-badge";
import { requestStatusTone, toneFor } from "@/components/common/status-tones";
import { TableSkeleton } from "@/components/common/table-skeleton";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCaption, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { DownloadMenu } from "@/features/downloads/components/download-menu";
import { RequestDecision } from "@/features/requests/components/request-decision";
import { REQUEST_TABS, apiQueryFor, listParams, parseRequestsQuery, type RequestsQuery } from "@/features/requests/query";
import { apiGet } from "@/lib/api";
import { isApiError } from "@/lib/api-error";
import { formatDateTimeLong, formatRange } from "@/lib/format";
import { labelOf } from "@/lib/labels";
import { getMeta } from "@/lib/meta";
import { requireStaff } from "@/lib/session";
import { withParams } from "@/lib/url";
import type { Meta, Page, RequestItem } from "@/types/api";

export const metadata: Metadata = { title: "Requests" };

const PAGE_SIZE = 20;

export default async function RequestsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireStaff();
  const meta = await getMeta();
  const query = parseRequestsQuery(await searchParams, meta);

  return (
    <>
      <PageHeader
        title="Requests"
        description="Technicians ask here to cancel a service or for a co-technician. Pause requests are shown too, but the client answers those in their app. This page updates by itself."
        actions={<DownloadMenu list="requests" />}
      />
      <LinkTabs
        label="Which requests"
        tabs={REQUEST_TABS.map((tab) => ({
          label: "status" in tab ? labelOf(meta.requestStatuses, tab.status) : "All",
          href: withParams("/requests", { ...listParams(query), tab: tab.key === "waiting" ? null : tab.key }),
          current: tab.key === query.tab,
        }))}
      />
      <Form key={JSON.stringify(query)} action="/requests" className="mb-4 flex flex-wrap items-end gap-3">
        {query.tab !== "waiting" ? <input type="hidden" name="tab" value={query.tab} /> : null}
        <div className="w-60 space-y-1.5">
          <Label htmlFor="requests-type">Kind of request</Label>
          <NativeSelect id="requests-type" name="type" defaultValue={query.type ?? ""}>
            <option value="">All kinds</option>
            {meta.requestTypes.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </NativeSelect>
        </div>
        <Button type="submit">Show</Button>
      </Form>
      <Suspense key={JSON.stringify(query)} fallback={<TableSkeleton label="Loading requests" />}>
        <Results query={query} meta={meta} />
      </Suspense>
    </>
  );
}

async function Results({ query, meta }: { query: RequestsQuery; meta: Meta }) {
  let page: Page<RequestItem>;
  try {
    page = await apiGet<Page<RequestItem>>("/requests", apiQueryFor(query, PAGE_SIZE));
  } catch (error) {
    unstable_rethrow(error);
    return <ErrorState message={isApiError(error) ? error.message : "Something went wrong. Please try again."} />;
  }

  if (page.items.length === 0) {
    return query.tab === "waiting" ? (
      <EmptyState title="Nothing is waiting" description="New requests from technicians appear here as soon as they are sent." />
    ) : (
      <EmptyState title="No requests here" description={query.type ? "Try another kind of request." : "Answered requests are kept here."} />
    );
  }

  const pickerMeta = { regions: meta.regions, roles: meta.roles };
  return (
    <>
      <div className="overflow-x-auto rounded-xl border bg-card">
        <Table>
          <TableCaption className="sr-only">Requests from technicians and clients</TableCaption>
          <TableHeader>
            <TableRow>
              <TableHead>Request</TableHead>
              <TableHead>Service</TableHead>
              <TableHead>Asked by</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Answer</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {page.items.map((request) => (
              <TableRow key={request.id} className="align-top">
                <TableCell className="max-w-72 whitespace-normal">
                  <p className="font-medium">{labelOf(meta.requestTypes, request.type)}</p>
                  {request.cancelReason ? <p className="text-sm">Reason: {labelOf(meta.cancelReasons, request.cancelReason)}</p> : null}
                  {request.reason ? <p className="text-sm break-words">“{request.reason}”</p> : null}
                  <p className="text-sm text-muted-foreground">{formatDateTimeLong(request.createdAt)}</p>
                </TableCell>
                <TableCell>
                  <Link href={`/services/${request.service.id}`} className="font-medium underline-offset-4 hover:underline focus-visible:underline">
                    {request.service.code}
                  </Link>
                  <p className="text-sm text-muted-foreground">
                    {labelOf(meta.serviceTypes, request.service.type)} for {request.service.client.name}
                  </p>
                  <p className="text-sm whitespace-nowrap text-muted-foreground">{formatRange(request.service.startAt, request.service.endAt)}</p>
                </TableCell>
                <TableCell>{request.requestedBy.name}</TableCell>
                <TableCell>
                  <StatusBadge label={labelOf(meta.requestStatuses, request.status)} tone={toneFor(requestStatusTone, request.status)} />
                </TableCell>
                <TableCell className="min-w-56 whitespace-normal">
                  {request.status === "PENDING" ? (
                    <RequestDecision
                      request={{ id: request.id, type: request.type }}
                      service={{ code: request.service.code, startAt: request.service.startAt, endAt: request.service.endAt }}
                      onService={[request.requestedBy.id]}
                      meta={pickerMeta}
                    />
                  ) : (
                    <div className="space-y-1 text-sm">
                      <p>
                        {request.decidedBy ? `${request.decidedBy.name}` : "Answered automatically"}
                        {request.decidedAt ? ` · ${formatDateTimeLong(request.decidedAt)}` : ""}
                      </p>
                      {request.decisionNote ? <p className="break-words text-muted-foreground">“{request.decisionNote}”</p> : null}
                    </div>
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      <CursorPager
        firstHref={query.cursor ? withParams("/requests", listParams(query)) : null}
        nextHref={page.nextCursor ? withParams("/requests", { ...listParams(query), cursor: page.nextCursor }) : null}
      />
    </>
  );
}
