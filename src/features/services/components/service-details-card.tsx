import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatDuration, formatRange } from "@/lib/format";
import { labelOf } from "@/lib/labels";
import type { Meta, ServiceDetail } from "@/types/api";

/** What was booked: when, where, the client, and the care notes the technician works from. */
export function ServiceDetailsCard({ service, meta }: { service: ServiceDetail; meta: Pick<Meta, "priorities" | "serviceTypes"> }) {
  const minutes = Math.round((Date.parse(service.endAt) - Date.parse(service.startAt)) / 60_000);
  return (
    <Card>
      <CardHeader>
        <CardTitle>Details</CardTitle>
      </CardHeader>
      <CardContent className="space-y-5">
        <div className="flex flex-wrap gap-2">
          {service.isSample ? <Badge variant="secondary">Sample service</Badge> : null}
          {service.overnight ? <Badge variant="secondary">Overnight</Badge> : null}
          {service.extensionApproved ? <Badge variant="secondary">Longer visit approved</Badge> : null}
        </div>
        <dl className="grid gap-x-4 gap-y-2 text-sm sm:grid-cols-[8rem_1fr]">
          <dt className="text-muted-foreground">When</dt>
          <dd>
            {formatRange(service.startAt, service.endAt)} <span className="text-muted-foreground">({formatDuration(minutes)}, India time)</span>
          </dd>
          <dt className="text-muted-foreground">Kind</dt>
          <dd>{labelOf(meta.serviceTypes, service.type)}</dd>
          <dt className="text-muted-foreground">Priority</dt>
          <dd>{labelOf(meta.priorities, service.priority)}</dd>
          <dt className="text-muted-foreground">Client</dt>
          <dd>
            {service.client.name} · {service.client.phone}
          </dd>
          <dt className="text-muted-foreground">Region</dt>
          <dd>{service.region.name}</dd>
          <dt className="text-muted-foreground">Address</dt>
          <dd className="break-words">
            {service.address}{" "}
            <a
              href={`https://www.openstreetmap.org/?mlat=${service.lat}&mlon=${service.lng}#map=17/${service.lat}/${service.lng}`}
              target="_blank"
              rel="noreferrer"
              className="whitespace-nowrap underline underline-offset-4"
            >
              Open the pin on a map<span className="sr-only"> (opens in a new tab)</span>
            </a>
          </dd>
        </dl>
        <section aria-labelledby="care-notes-heading" className="space-y-1">
          <h3 id="care-notes-heading" className="text-sm font-medium text-muted-foreground">
            Care notes
          </h3>
          <p className="whitespace-pre-wrap break-words">{service.careNotes}</p>
        </section>
      </CardContent>
    </Card>
  );
}
