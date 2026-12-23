import { formatRupees } from "@/lib/format";
import type { PaymentStatus } from "@/types/api";

/** The parts of a payment these lines are made from (the payment card on a service and the Payments list both have them). */
export interface PaymentMoney {
  status: PaymentStatus;
  cancellationFeePaise?: number | undefined;
  refundAmountPaise?: number | null | undefined;
  refundReference?: string | null | undefined;
}

/**
 * What a cancellation did to the money, in words: "Cancellation fee ₹250.00", "₹750.00 to be refunded" (or "refunded"
 * once the refund is recorded) and, for staff, the reference they typed when they recorded it. Missing figures (an older
 * API answer) simply give no line.
 */
export function cancellationLines(payment: PaymentMoney): string[] {
  const lines: string[] = [];
  const fee = payment.cancellationFeePaise ?? 0;
  if (fee > 0) lines.push(`Cancellation fee ${formatRupees(fee)}`);
  const refund = payment.refundAmountPaise ?? 0;
  if (refund > 0) {
    if (payment.status === "REFUNDED") lines.push(`${formatRupees(refund)} refunded`);
    else if (payment.status === "REFUND_PENDING") lines.push(`${formatRupees(refund)} to be refunded`);
  }
  if (payment.status === "REFUNDED" && payment.refundReference) lines.push(`Refund reference: ${payment.refundReference}`);
  return lines;
}
