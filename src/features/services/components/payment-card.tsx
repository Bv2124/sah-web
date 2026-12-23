import { RetryButton } from "@/components/common/retry-button";
import { StatusBadge } from "@/components/common/status-badge";
import { paymentStatusTone, payoutStatusTone, toneFor } from "@/components/common/status-tones";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { cancellationLines } from "@/features/payments/money-lines";
import { MarkCashButton, MarkPayoutPaidButton, MarkRefundedButton } from "@/features/payments/components/payment-buttons";
import { formatDateTimeLong, formatRupees } from "@/lib/format";
import { labelOf } from "@/lib/labels";
import type { Meta, PayoutItem, ServiceDetail } from "@/types/api";

/**
 * The client's payment for the service, and the technician's payout once it is completed. The buttons come from the
 * API (canMarkCash, canMarkRefunded, canMarkPaid), so they only appear when recording it would be accepted.
 */
export function PaymentCard({
  service,
  payouts,
  meta,
}: {
  service: Pick<ServiceDetail, "id" | "code" | "status" | "paymentMode" | "payment">;
  /** null when they couldn't be loaded. */
  payouts: PayoutItem[] | null;
  meta: Pick<Meta, "paymentStatuses" | "paymentModes" | "paymentMethods" | "payoutStatuses">;
}) {
  const { payment } = service;
  return (
    <Card>
      <CardHeader>
        <CardTitle>Payment</CardTitle>
        <CardDescription>{labelOf(meta.paymentModes, service.paymentMode)}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        {payment ? (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-3">
              <span className="text-2xl font-semibold">{formatRupees(payment.amountPaise)}</span>
              <StatusBadge label={labelOf(meta.paymentStatuses, payment.status)} tone={toneFor(paymentStatusTone, payment.status)} />
            </div>
            <dl className="grid gap-1 text-sm sm:grid-cols-[7rem_1fr]">
              {payment.method ? (
                <>
                  <dt className="text-muted-foreground">Paid by</dt>
                  <dd>{labelOf(meta.paymentMethods, payment.method)}</dd>
                </>
              ) : null}
              {payment.paidAt ? (
                <>
                  <dt className="text-muted-foreground">Paid</dt>
                  <dd>{formatDateTimeLong(payment.paidAt)}</dd>
                </>
              ) : null}
              {payment.refundedAt ? (
                <>
                  <dt className="text-muted-foreground">Refunded</dt>
                  <dd>{formatDateTimeLong(payment.refundedAt)}</dd>
                </>
              ) : null}
            </dl>
            {cancellationLines(payment).length > 0 ? (
              <ul className="space-y-0.5 text-sm font-medium">
                {cancellationLines(payment).map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ul>
            ) : null}
            {payment.status === "REFUND_PENDING" ? (
              <p className="text-sm">The service was cancelled after it was paid for. Refund the client, then mark it here.</p>
            ) : null}
            {payment.status === "PENDING" && service.status === "CANCELLED" && (payment.cancellationFeePaise ?? 0) > 0 ? (
              <p className="text-sm">The service was cancelled. The client still owes the cancellation fee shown above.</p>
            ) : null}
            {payment.canMarkCash || payment.canMarkRefunded ? (
              <div className="flex flex-wrap gap-2">
                {payment.canMarkCash ? <MarkCashButton serviceId={service.id} code={service.code} amountPaise={payment.amountPaise} size="sm" /> : null}
                {payment.canMarkRefunded ? (
                  <MarkRefundedButton serviceId={service.id} code={service.code} amountPaise={payment.refundAmountPaise ?? payment.amountPaise} size="sm" />
                ) : null}
              </div>
            ) : payment.status === "PENDING" && service.paymentMode === "PAY_AFTER" && service.status !== "COMPLETED" && service.status !== "CANCELLED" ? (
              <p className="text-sm text-muted-foreground">The client pays once the service is completed.</p>
            ) : null}
          </div>
        ) : (
          <p className="text-muted-foreground">There is no payment for this service.</p>
        )}

        <section aria-labelledby="payout-heading" className="space-y-2">
          <h3 id="payout-heading" className="text-sm font-medium text-muted-foreground">
            Technician’s payout
          </h3>
          {payouts === null ? (
            <div className="space-y-2">
              <p className="text-sm text-destructive">We couldn’t load the payout just now.</p>
              <RetryButton size="sm" />
            </div>
          ) : payouts.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              {service.status === "COMPLETED" ? "No payout for this service." : "Made when the service is completed: the lead’s share of the amount."}
            </p>
          ) : (
            <ul className="space-y-2">
              {payouts.map((payout) => (
                <li key={payout.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border p-3">
                  <div>
                    <p className="font-medium">
                      {formatRupees(payout.amountPaise)} to {payout.technician.name}
                    </p>
                    <p className="text-sm text-muted-foreground">{payout.paidAt ? `Paid ${formatDateTimeLong(payout.paidAt)}` : `Since ${formatDateTimeLong(payout.createdAt)}`}</p>
                    {payout.statusNote ? <p className="text-sm font-medium">{payout.statusNote}</p> : null}
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusBadge label={labelOf(meta.payoutStatuses, payout.status)} tone={toneFor(payoutStatusTone, payout.status)} />
                    {payout.status === "PENDING" ? (
                      <MarkPayoutPaidButton
                        payoutId={payout.id}
                        technician={payout.technician.name}
                        code={service.code}
                        amountPaise={payout.amountPaise}
                        size="sm"
                        disabled={!payout.canMarkPaid}
                      />
                    ) : null}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </CardContent>
    </Card>
  );
}
