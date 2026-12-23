"use server";

import { z } from "zod";
import { apiPost } from "@/lib/api";
import { failed, type ActionResult } from "@/lib/action";
import { invalidInput, runAction } from "@/lib/actions";
import { requireStaff } from "@/lib/session";
import type { PayoutItem, ServiceDetail } from "@/types/api";

// Staff record what happened outside the app: cash handed over, a refund sent, a technician paid. Nothing here moves
// money. The API decides whether each is allowed now (the same rules that set canMarkCash / canMarkRefunded /
// canMarkPaid, which is what the buttons are shown from) and a second press of the same button is refused in words.

const idSchema = z.string().min(1).max(64);
/** A bank or UPI reference, or a short note, kept with the refund. Blank is the same as none. */
const referenceSchema = z.string().trim().max(100, "Use 100 characters or fewer.").optional();

/** The client paid in cash: the payment becomes Paid. */
export async function markCashAction(serviceId: unknown): Promise<ActionResult<ServiceDetail>> {
  await requireStaff();
  const id = idSchema.safeParse(serviceId);
  if (!id.success) return invalidInput(id.error);
  return runAction(() => apiPost<ServiceDetail>(`/payments/${encodeURIComponent(id.data)}/mark-cash`, {}));
}

/** The refund of a cancelled, paid service was sent: the payment becomes Refunded. `reference` is optional (UPI / bank reference). */
export async function markRefundedAction(serviceId: unknown, reference?: unknown): Promise<ActionResult<ServiceDetail>> {
  await requireStaff();
  const id = idSchema.safeParse(serviceId);
  const ref = referenceSchema.safeParse(reference ?? undefined);
  if (!id.success) return invalidInput(id.error);
  if (!ref.success) return failed("VALIDATION_ERROR", "Please check the highlighted details.", { reference: ref.error.issues[0]?.message ?? "Use 100 characters or fewer." });
  return runAction(() => apiPost<ServiceDetail>(`/payments/${encodeURIComponent(id.data)}/mark-refunded`, ref.data ? { reference: ref.data } : {}));
}

/** The technician's share was paid to them: the payout becomes Paid. */
export async function markPayoutPaidAction(payoutId: unknown): Promise<ActionResult<PayoutItem>> {
  await requireStaff();
  const id = idSchema.safeParse(payoutId);
  if (!id.success) return invalidInput(id.error);
  return runAction(() => apiPost<PayoutItem>(`/payouts/${encodeURIComponent(id.data)}/mark-paid`, {}));
}
