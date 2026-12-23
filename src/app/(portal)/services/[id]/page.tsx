import type { Metadata } from "next";
import Link from "next/link";
import { notFound, unstable_rethrow } from "next/navigation";
import { ErrorState } from "@/components/common/error-state";
import { PageHeader } from "@/components/common/page-header";
import { StatusBadge } from "@/components/common/status-badge";
import { serviceStatusTone, toneFor } from "@/components/common/status-tones";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { RequestDecision } from "@/features/requests/components/request-decision";
import { ActivityCard } from "@/features/services/components/activity-card";
import { AssignmentPanel } from "@/features/services/components/assignment-panel";
import { CancelServiceDialog } from "@/features/services/components/cancel-service-dialog";
import { ChangeTimesDialog } from "@/features/services/components/change-times-dialog";
import { ChatHistoryCard } from "@/features/services/components/chat-history-card";
import { ChecklistsCard } from "@/features/services/components/checklists-card";
import { HoldButtons } from "@/features/services/components/hold-buttons";
import { LiveLocationCard } from "@/features/services/components/live-location-card";
import { PaymentCard } from "@/features/services/components/payment-card";
import { ReviewCard } from "@/features/services/components/review-card";
import { ServiceDetailsCard } from "@/features/services/components/service-details-card";
import { StatusTimeline } from "@/features/services/components/status-timeline";
import { apiGet } from "@/lib/api";
import { isApiError } from "@/lib/api-error";
import { formatDateTimeLong } from "@/lib/format";
import { labelOf } from "@/lib/labels";
import { getMeta } from "@/lib/meta";
import { requireStaff } from "@/lib/session";
import type { AuditItem, ChatMessage, LocationPoint, Meta, Page, PayoutItem, ServiceDetail } from "@/types/api";

export const metadata: Metadata = { title: "Service" };

/** The latest messages first; "Older messages" on the card reads the pages before. */
const CHAT_LIMIT = 50;
/** The latest changes; the rest are in Activity. */
const ACTIVITY_LIMIT = 6;

export default async function ServicePage({ params }: { params: Promise<{ id: string }> }) {
  await requireStaff();
  const { id } = await params;
  const meta = await getMeta();

  let service: ServiceDetail;
  try {
    service = await apiGet<ServiceDetail>(`/services/${encodeURIComponent(id)}`);
  } catch (error) {
    unstable_rethrow(error); // Next's own redirect (signed out) and not-found must not be mistaken for a failure
    if (isApiError(error) && error.status === 404) notFound();
    return <ErrorState message={isApiError(error) ? error.message : "Something went wrong. Please try again."} />;
  }

  const encoded = encodeURIComponent(service.id);
  const tracking = service.allowedActions.includes("track");
  const [location, chat, payouts, activity] = await Promise.allSettled([
    tracking ? apiGet<LocationPoint>(`/services/${encoded}/location`) : Promise.resolve(null),
    apiGet<Page<ChatMessage>>(`/services/${encoded}/messages`, { limit: CHAT_LIMIT }),
    // A payout exists only once the service is completed.
    service.status === "COMPLETED" ? apiGet<Page<PayoutItem>>("/payouts", { serviceId: service.id, limit: 10 }) : Promise.resolve({ items: [], nextCursor: null }),
    apiGet<Page<AuditItem>>("/audit", { entityType: "Service", entityId: service.id, limit: ACTIVITY_LIMIT }),
  ]);

  const actions = service.allowedActions;
  return (
    <>
      <PageHeader
        title={service.code}
        description={`${labelOf(meta.serviceTypes, service.type)} for ${service.client.name}`}
        actions={
          <>
            <StatusBadge label={labelOf(meta.serviceStatuses, service.status)} tone={toneFor(serviceStatusTone, service.status)} />
            {actions.includes("change-times") ? (
              <ChangeTimesDialog
                service={{ id: service.id, status: service.status, startAt: service.startAt, endAt: service.endAt, overnight: service.overnight, extensionApproved: service.extensionApproved }}
                bookingWindow={meta.bookingWindow}
              />
            ) : null}
            <HoldButtons serviceId={service.id} code={service.code} allowedActions={actions} />
            {actions.includes("cancel") ? <CancelServiceDialog serviceId={service.id} code={service.code} cancelReasons={meta.cancelReasons} /> : null}
            <Button asChild variant="ghost">
              <Link href="/services">Back to services</Link>
            </Button>
          </>
        }
      />

      <div className="grid gap-6 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <div className="space-y-6">
          <ServiceDetailsCard service={service} meta={meta} />
          {service.hold ? <HoldNote hold={service.hold} meta={meta} /> : null}
          {service.pendingRequests.length > 0 ? <PendingRequestsCard service={service} meta={meta} /> : null}
          {tracking ? <LiveLocationCard serviceId={service.id} address={{ lat: service.lat, lng: service.lng }} initial={settled(location)} /> : <LocationNote service={service} />}
          <ChecklistsCard checklists={service.checklists} template={meta.checklistTemplate} />
          <ChatHistoryCard serviceId={service.id} messages={settled(chat)?.items ?? null} nextCursor={settled(chat)?.nextCursor ?? null} roles={meta.roles} />
        </div>
        <div className="space-y-6">
          <AssignmentPanel
            service={{
              id: service.id,
              code: service.code,
              status: service.status,
              isSample: service.isSample,
              startAt: service.startAt,
              endAt: service.endAt,
              region: service.region,
              primary: service.primary,
              coTechs: service.coTechs,
              allowedActions: service.allowedActions,
            }}
            meta={pickerMeta(meta)}
          />
          <StatusTimeline service={service} cancelReasons={meta.cancelReasons} />
          <PaymentCard service={service} payouts={settled(payouts)?.items ?? null} meta={meta} />
          <ReviewCard review={service.review} />
          <ActivityCard serviceId={service.id} items={settled(activity)?.items ?? null} hasMore={Boolean(settled(activity)?.nextCursor)} />
        </div>
      </div>
    </>
  );
}

/**
 * The value of a call that is allowed to fail without failing the page (its card says so instead). A missing location
 * – nothing shared yet, or the window just closed – is simply "no point". A trip to the sign-in page still happens.
 */
function settled<T>(result: PromiseSettledResult<T>): T | null {
  if (result.status === "fulfilled") return result.value;
  unstable_rethrow(result.reason);
  return null;
}

/** Only what the people picker shows (client components get just what they use). */
const pickerMeta = (meta: Meta) => ({ regions: meta.regions, roles: meta.roles });

function LocationNote({ service }: { service: ServiceDetail }) {
  if (service.status === "COMPLETED" || service.status === "CANCELLED") return null;
  const text = !service.primary
    ? "Live location appears once someone is assigned, from 2 hours before the start."
    : `Live location appears from ${formatDateTimeLong(service.locationWindow.availableFrom)}, 2 hours before the start.`;
  return (
    <Card>
      <CardHeader>
        <CardTitle>Live location</CardTitle>
        <CardDescription>{text}</CardDescription>
      </CardHeader>
    </Card>
  );
}

/** Requests waiting on this service. Staff answer cancel and co-technician requests here or in Requests. */
function PendingRequestsCard({ service, meta }: { service: ServiceDetail; meta: Meta }) {
  const people = [...(service.primary ? [service.primary] : []), ...service.coTechs];
  const onService = people.map((person) => person.id);
  return (
    <Card className="border-primary/60">
      <CardHeader>
        <CardTitle>Waiting for an answer</CardTitle>
        <CardDescription>
          Also listed in <Link href="/requests" className="underline underline-offset-4">Requests</Link>.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <ul className="space-y-4">
          {service.pendingRequests.map((request) => (
            <li key={request.id} className="space-y-2 rounded-lg border p-3">
              <p className="font-medium">{labelOf(meta.requestTypes, request.type)}</p>
              <p className="text-sm text-muted-foreground">
                Asked by {people.find((person) => person.id === request.requestedById)?.name ?? "the technician"} · {formatDateTimeLong(request.createdAt)}
              </p>
              {request.cancelReason ? <p className="text-sm">Reason: {labelOf(meta.cancelReasons, request.cancelReason)}</p> : null}
              {request.reason ? <p className="text-sm">“{request.reason}”</p> : null}
              <RequestDecision
                request={{ id: request.id, type: request.type }}
                service={{ code: service.code, startAt: service.startAt, endAt: service.endAt, regionId: service.region.id, isSample: service.isSample }}
                onService={onService}
                meta={pickerMeta(meta)}
              />
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}

/** Why the service is on hold and what taking the hold off does. */
function HoldNote({ hold, meta }: { hold: NonNullable<ServiceDetail["hold"]>; meta: Meta }) {
  const back = labelOf(meta.serviceStatuses, hold.fromStatus).toLowerCase();
  return (
    <Card>
      <CardHeader>
        <CardTitle>On hold</CardTitle>
        <CardDescription>
          {hold.byStaff
            ? `Staff put this service on hold. Only staff can take it off hold; it then goes back to ${back}.`
            : `The client agreed to the technician's request to pause. The technician resumes it, or staff can take it off hold; it then goes back to ${back}.`}
        </CardDescription>
      </CardHeader>
    </Card>
  );
}
