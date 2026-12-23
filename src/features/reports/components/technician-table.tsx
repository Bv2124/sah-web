import Link from "next/link";
import { StatusBadge } from "@/components/common/status-badge";
import { serviceStatusTone, toneFor } from "@/components/common/status-tones";
import { Table, TableBody, TableCaption, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatDateTime } from "@/lib/format";
import { labelOf } from "@/lib/labels";
import type { Meta, ServiceRef, TechnicianReport } from "@/types/api";
import { countOf, formatCount, formatPercent } from "../numbers";

const linkClass = "font-medium underline-offset-4 hover:underline focus-visible:underline";

/** Per technician (docs/SPEC.md §12): the chosen dates' figures, then where they are now and what comes next. */
export function TechnicianTable({ items, meta }: { items: TechnicianReport[]; meta: Pick<Meta, "serviceStatuses"> }) {
  return (
    <div className="overflow-x-auto rounded-xl border bg-card">
      <Table>
        <TableCaption className="sr-only">Technicians, with their figures for the chosen dates, where they are now and what comes next</TableCaption>
        <TableHeader>
          <TableRow>
            <TableHead>Technician</TableHead>
            <TableHead className="text-right">Assigned</TableHead>
            <TableHead className="text-right">Completed</TableHead>
            <TableHead>On-time starts</TableHead>
            <TableHead>Average rating</TableHead>
            <TableHead>Right now</TableHead>
            <TableHead>Next service</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {items.map((item) => (
            <TableRow key={item.technician.id} className="align-top">
              <TableCell>
                <Link href={`/people/${item.technician.id}`} className={linkClass}>
                  {item.technician.name}
                </Link>
                <p className="text-sm text-muted-foreground">{item.technician.region?.name ?? "No region"}</p>
                {item.technician.isActive ? null : <StatusBadge label="Turned off" tone="stopped" className="mt-1" />}
              </TableCell>
              <TableCell className="text-right tabular-nums">{formatCount(item.assigned)}</TableCell>
              <TableCell className="text-right tabular-nums">{formatCount(item.completed)}</TableCell>
              <TableCell>
                {item.onTimeRate === null ? (
                  <span className="text-muted-foreground">Nothing started</span>
                ) : (
                  <>
                    {formatPercent(item.onTimeRate)} <span className="text-muted-foreground">({formatCount(item.onTime)} of {formatCount(item.started)})</span>
                  </>
                )}
              </TableCell>
              <TableCell>
                {item.averageRating === null ? (
                  <span className="text-muted-foreground">No reviews</span>
                ) : (
                  <>
                    {item.averageRating.toFixed(1)} out of 5{" "}
                    <span className="text-muted-foreground">({countOf(item.ratingCount, "review", "reviews")})</span>
                  </>
                )}
              </TableCell>
              <TableCell>
                {item.busyWith ? <ServiceRefCell service={item.busyWith} meta={meta} prefix="Busy with" /> : "Free"}
              </TableCell>
              <TableCell>
                {item.next ? <ServiceRefCell service={item.next} meta={meta} /> : <span className="text-muted-foreground">Nothing booked</span>}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

function ServiceRefCell({ service, meta, prefix }: { service: ServiceRef; meta: Pick<Meta, "serviceStatuses">; prefix?: string }) {
  return (
    <>
      <p>
        {prefix ? `${prefix} ` : null}
        <Link href={`/services/${service.id}`} className={linkClass}>
          {service.code}
        </Link>
      </p>
      <p className="text-sm whitespace-nowrap text-muted-foreground">{formatDateTime(service.startAt)}</p>
      {prefix ? <StatusBadge label={labelOf(meta.serviceStatuses, service.status)} tone={toneFor(serviceStatusTone, service.status)} className="mt-1" /> : null}
    </>
  );
}
