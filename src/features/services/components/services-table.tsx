"use client";

import { useState } from "react";
import Link from "next/link";
import { ChevronDown, Clock, UserRound } from "lucide-react";
import { StatusBadge } from "@/components/common/status-badge";
import { paymentStatusTone, serviceStatusTone, toneFor } from "@/components/common/status-tones";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Table, TableBody, TableCaption, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatRange, formatRupees } from "@/lib/format";
import { labelOf } from "@/lib/labels";
import type { Meta, ServiceListItem } from "@/types/api";
import { BULK_KINDS, STATUS_KINDS, type BulkKind } from "../bulk";
import { BulkChangeDialog } from "./bulk-change-dialog";

type TableMeta = Pick<Meta, "serviceTypes" | "serviceStatuses" | "paymentStatuses" | "cancelReasons" | "bookingWindow">;

/**
 * One page of services for staff. Each row opens the service; ticking rows offers changes for all of them at once
 * (times, technician, status). Which services can take a change is decided by the API, and shown before anything changes.
 */
export function ServicesTable({ items, meta }: { items: ServiceListItem[]; meta: TableMeta }) {
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set());
  const [kind, setKind] = useState<BulkKind | null>(null);

  const allChecked = items.length > 0 && items.every((s) => selected.has(s.id));
  const someChecked = !allChecked && items.some((s) => selected.has(s.id));
  const toggle = (id: string, on: boolean) =>
    setSelected((current) => {
      const next = new Set(current);
      if (on) next.add(id);
      else next.delete(id);
      return next;
    });
  const ids = items.filter((s) => selected.has(s.id)).map((s) => s.id);

  return (
    <>
      {ids.length > 0 ? (
        <div
          role="toolbar"
          aria-label="Change the selected services"
          className="mb-3 flex flex-wrap items-center gap-2 rounded-xl border bg-card p-3"
        >
          <span className="mr-2 text-sm font-medium" aria-live="polite">
            {ids.length} selected
          </span>
          <Button variant="outline" size="sm" onClick={() => setKind("change-times")}>
            <Clock aria-hidden />
            Change times
          </Button>
          <Button variant="outline" size="sm" onClick={() => setKind("assign")}>
            <UserRound aria-hidden />
            Change technician
          </Button>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" size="sm">
                Change status
                <ChevronDown aria-hidden />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start">
              <DropdownMenuLabel>Change status to</DropdownMenuLabel>
              {STATUS_KINDS.map((option) => (
                <DropdownMenuItem
                  key={option}
                  onSelect={() => setKind(option)}
                  className={option === "cancel" ? "text-destructive focus:text-destructive" : undefined}
                >
                  {BULK_KINDS[option].label}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
          <Button variant="ghost" size="sm" onClick={() => setSelected(new Set())}>
            Clear selection
          </Button>
        </div>
      ) : null}

      <div className="overflow-x-auto rounded-xl border bg-card">
        <Table>
          <TableCaption className="sr-only">Services</TableCaption>
          <TableHeader>
            <TableRow>
              <TableHead className="w-10">
                <Checkbox
                  aria-label={allChecked ? "Unselect all services on this page" : "Select all services on this page"}
                  checked={allChecked ? true : someChecked ? "indeterminate" : false}
                  onCheckedChange={(on) => setSelected(on === true ? new Set(items.map((s) => s.id)) : new Set())}
                />
              </TableHead>
              <TableHead>Service</TableHead>
              <TableHead>When</TableHead>
              <TableHead>Client</TableHead>
              <TableHead>Region</TableHead>
              <TableHead>Technician</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Payment</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {items.map((service) => (
              <TableRow key={service.id} data-state={selected.has(service.id) ? "selected" : undefined}>
                <TableCell>
                  <Checkbox
                    aria-label={`Select ${service.code}`}
                    checked={selected.has(service.id)}
                    onCheckedChange={(on) => toggle(service.id, on === true)}
                  />
                </TableCell>
                <TableCell>
                  <Link href={`/services/${service.id}`} className="font-medium underline-offset-4 hover:underline focus-visible:underline">
                    {service.code}
                  </Link>
                  <div className="text-sm text-muted-foreground">{labelOf(meta.serviceTypes, service.type)}</div>
                  {service.isSample ? <Badge variant="secondary">Sample</Badge> : null}
                </TableCell>
                <TableCell className="whitespace-nowrap">
                  {formatRange(service.startAt, service.endAt)}
                  {service.overnight ? <div className="text-sm text-muted-foreground">Overnight</div> : null}
                </TableCell>
                <TableCell>{service.client.name}</TableCell>
                <TableCell>{service.region.name}</TableCell>
                <TableCell>{service.primary?.name ?? <span className="text-muted-foreground">Needs someone</span>}</TableCell>
                <TableCell>
                  <StatusBadge label={labelOf(meta.serviceStatuses, service.status)} tone={toneFor(serviceStatusTone, service.status)} />
                </TableCell>
                <TableCell className="whitespace-nowrap">
                  {service.amountPaise !== null ? <div>{formatRupees(service.amountPaise)}</div> : null}
                  {service.paymentStatus ? (
                    <StatusBadge label={labelOf(meta.paymentStatuses, service.paymentStatus)} tone={toneFor(paymentStatusTone, service.paymentStatus)} />
                  ) : null}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      {kind ? (
        <BulkChangeDialog
          key={kind}
          kind={kind}
          serviceIds={ids}
          meta={{ cancelReasons: meta.cancelReasons, bookingWindow: meta.bookingWindow }}
          onClose={() => setKind(null)}
          onApplied={() => setSelected(new Set())}
        />
      ) : null}
    </>
  );
}
