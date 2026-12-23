import Link from "next/link";
import { StatusBadge } from "@/components/common/status-badge";
import { paymentStatusTone, payoutStatusTone, serviceStatusTone, toneFor } from "@/components/common/status-tones";
import { Table, TableBody, TableCaption, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatDateTimeLong, formatRange, formatRupees } from "@/lib/format";
import { labelOf } from "@/lib/labels";
import type { Meta, PaymentItem, PayoutItem } from "@/types/api";
import { cancellationLines } from "../money-lines";
import { MarkCashButton, MarkPayoutPaidButton, MarkRefundedButton } from "./payment-buttons";

type Labels = Pick<Meta, "serviceTypes" | "serviceStatuses" | "paymentStatuses" | "paymentModes" | "paymentMethods" | "payoutStatuses">;

function ServiceCell({ service, meta }: { service: PaymentItem["service"] | PayoutItem["service"]; meta: Labels }) {
  return (
    <>
      <Link href={`/services/${service.id}`} className="font-medium underline-offset-4 hover:underline focus-visible:underline">
        {service.code}
      </Link>
      <p className="text-sm text-muted-foreground">{labelOf(meta.serviceTypes, service.type)}</p>
      <p className="text-sm whitespace-nowrap text-muted-foreground">{formatRange(service.startAt, service.endAt)}</p>
      <StatusBadge label={labelOf(meta.serviceStatuses, service.status)} tone={toneFor(serviceStatusTone, service.status)} className="mt-1" />
    </>
  );
}

/** Clients' payments, with "Record cash payment" and "Mark refund as sent" where the API allows them. */
export function PaymentsTable({ items, meta }: { items: PaymentItem[]; meta: Labels }) {
  return (
    <div className="overflow-x-auto rounded-xl border bg-card">
      <Table>
        <TableCaption className="sr-only">Payments from clients</TableCaption>
        <TableHeader>
          <TableRow>
            <TableHead>Service</TableHead>
            <TableHead>Client</TableHead>
            <TableHead>Amount</TableHead>
            <TableHead>Status</TableHead>
            <TableHead>Details</TableHead>
            <TableHead>
              <span className="sr-only">Actions</span>
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {items.map((payment) => (
            <TableRow key={payment.id} className="align-top">
              <TableCell>
                <ServiceCell service={payment.service} meta={meta} />
              </TableCell>
              <TableCell>{payment.service.client.name}</TableCell>
              <TableCell className="whitespace-nowrap font-medium">{formatRupees(payment.amountPaise)}</TableCell>
              <TableCell>
                <StatusBadge label={labelOf(meta.paymentStatuses, payment.status)} tone={toneFor(paymentStatusTone, payment.status)} />
              </TableCell>
              <TableCell className="text-sm">
                <p>{labelOf(meta.paymentModes, payment.service.paymentMode)}</p>
                {payment.method ? <p className="text-muted-foreground">{labelOf(meta.paymentMethods, payment.method)}</p> : null}
                {payment.paidAt ? <p className="text-muted-foreground">Paid {formatDateTimeLong(payment.paidAt)}</p> : null}
                {payment.refundedAt ? <p className="text-muted-foreground">Refunded {formatDateTimeLong(payment.refundedAt)}</p> : null}
                {cancellationLines(payment).map((line) => (
                  <p key={line} className="font-medium">
                    {line}
                  </p>
                ))}
              </TableCell>
              <TableCell>
                <div className="flex flex-col items-start gap-2">
                  {payment.canMarkCash ? <MarkCashButton serviceId={payment.service.id} code={payment.service.code} amountPaise={payment.amountPaise} size="sm" /> : null}
                  {payment.canMarkRefunded ? (
                    <MarkRefundedButton
                      serviceId={payment.service.id}
                      code={payment.service.code}
                      amountPaise={payment.refundAmountPaise ?? payment.amountPaise}
                      size="sm"
                    />
                  ) : null}
                </div>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

/** Technicians' payouts (their share of completed services), with "Mark paid" while one is pending (switched off, with the reason beside it, until the client's payment is in). */
export function PayoutsTable({ items, meta }: { items: PayoutItem[]; meta: Labels }) {
  return (
    <div className="overflow-x-auto rounded-xl border bg-card">
      <Table>
        <TableCaption className="sr-only">Payouts to technicians</TableCaption>
        <TableHeader>
          <TableRow>
            <TableHead>Technician</TableHead>
            <TableHead>Service</TableHead>
            <TableHead>Amount</TableHead>
            <TableHead>Status</TableHead>
            <TableHead>Dates</TableHead>
            <TableHead>
              <span className="sr-only">Actions</span>
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {items.map((payout) => (
            <TableRow key={payout.id} className="align-top">
              <TableCell className="font-medium">{payout.technician.name}</TableCell>
              <TableCell>
                <ServiceCell service={payout.service} meta={meta} />
              </TableCell>
              <TableCell className="whitespace-nowrap font-medium">{formatRupees(payout.amountPaise)}</TableCell>
              <TableCell>
                <StatusBadge label={labelOf(meta.payoutStatuses, payout.status)} tone={toneFor(payoutStatusTone, payout.status)} />
                {payout.statusNote ? <p className="mt-1 text-sm">{payout.statusNote}</p> : null}
              </TableCell>
              <TableCell className="text-sm">
                <p>Created {formatDateTimeLong(payout.createdAt)}</p>
                {payout.paidAt ? <p className="text-muted-foreground">Paid {formatDateTimeLong(payout.paidAt)}</p> : null}
              </TableCell>
              <TableCell>
                {payout.status === "PENDING" ? (
                  <MarkPayoutPaidButton
                    payoutId={payout.id}
                    technician={payout.technician.name}
                    code={payout.service.code}
                    amountPaise={payout.amountPaise}
                    size="sm"
                    disabled={!payout.canMarkPaid}
                  />
                ) : null}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
