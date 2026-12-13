import type { PaymentStatus, PayoutStatus, RequestStatus, ServiceStatus } from "@/types/api";

/** How a status looks. The word is always shown as well – colour alone never carries the meaning. */
export type Tone = "waiting" | "assigned" | "active" | "done" | "paused" | "stopped" | "paid" | "refund";

export const serviceStatusTone: Record<ServiceStatus, Tone> = {
  UNASSIGNED: "waiting",
  ASSIGNED: "assigned",
  IN_PROGRESS: "active",
  ON_HOLD: "paused",
  COMPLETED: "done",
  CANCELLED: "stopped",
};

export const paymentStatusTone: Record<PaymentStatus, Tone> = {
  PENDING: "waiting",
  PAID: "paid",
  REFUND_PENDING: "refund",
  REFUNDED: "done",
};

export const payoutStatusTone: Record<PayoutStatus, Tone> = {
  PENDING: "waiting",
  PAID: "paid",
};

export const requestStatusTone: Record<RequestStatus, Tone> = {
  PENDING: "waiting",
  APPROVED: "done",
  DECLINED: "stopped",
};

/** Looks up a tone for a code the portal may not know yet (a newer API) – unknown ones look like "waiting". */
export const toneFor = (table: Record<string, Tone>, code: string | null | undefined): Tone =>
  (code ? table[code] : undefined) ?? "waiting";
