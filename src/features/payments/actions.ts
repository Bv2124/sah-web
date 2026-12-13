"use server";

import { z } from "zod";
import { apiPost } from "@/lib/api";
import type { ActionResult } from "@/lib/action";
import { invalidInput, runAction } from "@/lib/actions";
import { requireStaff } from "@/lib/session";
import type { PayoutItem, ServiceDetail } from "@/types/api";

// Staff record what happened outside the app: cash handed over, a refund sent, a technician paid. Nothing here moves
// money. The API decides whether each is allowed now (the same rules that set canMarkCash / canMarkRefunded /
// canMarkPaid, which is what the buttons are shown from) and a second press of the same button is refused in words.

const idSchema = z.string().min(1).max(64);

/** The client paid in cash: the payment becomes Paid. */
export async function markCashAction(serviceId: unknown): Promise<ActionResult<ServiceDetail>> {
  await requireStaff();
  const id = idSchema.safeParse(serviceId);
  if (!id.success) return invalidInput(id.error);
  return runAction(() => apiPost<ServiceDetail>(`/payments/${encodeURIComponent(id.data)}/mark-cash`, {}));
}

/** The refund of a cancelled, paid service was sent: the payment becomes Refunded. */
export async function markRefundedAction(serviceId: unknown): Promise<ActionResult<ServiceDetail>> {
  await requireStaff();
  const id = idSchema.safeParse(serviceId);
  if (!id.success) return invalidInput(id.error);
  return runAction(() => apiPost<ServiceDetail>(`/payments/${encodeURIComponent(id.data)}/mark-refunded`, {}));
}

/** The technician's share was paid to them: the payout becomes Paid. */
export async function markPayoutPaidAction(payoutId: unknown): Promise<ActionResult<PayoutItem>> {
  await requireStaff();
  const id = idSchema.safeParse(payoutId);
  if (!id.success) return invalidInput(id.error);
  return runAction(() => apiPost<PayoutItem>(`/payouts/${encodeURIComponent(id.data)}/mark-paid`, {}));
}
