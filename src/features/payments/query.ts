import { z } from "zod";
import { dayBounds, firstParam, knownCode, optionalDay, optionalText } from "@/lib/query-params";
import type { Meta } from "@/types/api";

// The address of the payments page: which list (client payments or technician payouts), the filters and the page.
// Status and method codes are kept only if GET /api/meta lists them for that list, so an old bookmark never errors.

export const PAYMENT_VIEWS = [
  { key: "payments", label: "Payments from clients" },
  { key: "payouts", label: "Payouts to technicians" },
] as const;

export type PaymentView = (typeof PAYMENT_VIEWS)[number]["key"];

const schema = z.object({
  view: z.enum(["payments", "payouts"]).catch("payments"),
  status: optionalText(20),
  /** Payments only: RAZORPAY or CASH. */
  method: optionalText(20),
  /** A service code or number; otherwise part of the client's (payments) or the technician's (payouts) name. */
  q: optionalText(80),
  /** Payments: the day the service starts. Payouts: the day the payout was created (when the service was completed). */
  from: optionalDay,
  to: optionalDay,
  cursor: optionalText(300),
});

export type PaymentsQuery = z.infer<typeof schema>;

export function parsePaymentsQuery(
  params: Record<string, string | string[] | undefined>,
  meta: Pick<Meta, "paymentStatuses" | "payoutStatuses" | "paymentMethods">,
): PaymentsQuery {
  const query = schema.parse({
    view: firstParam(params["view"]),
    status: firstParam(params["status"]),
    method: firstParam(params["method"]),
    q: firstParam(params["q"]),
    from: firstParam(params["from"]),
    to: firstParam(params["to"]),
    cursor: firstParam(params["cursor"]),
  });
  const payments = query.view === "payments";
  return {
    ...query,
    status: knownCode(query.status, payments ? meta.paymentStatuses : meta.payoutStatuses),
    method: payments ? knownCode(query.method, meta.paymentMethods) : undefined,
  };
}

export const isFiltered = (query: PaymentsQuery): boolean => Boolean(query.status || query.method || query.q || query.from || query.to);

/** The address parts that describe the list (everything but the page). */
export const listParams = (query: PaymentsQuery) => ({
  view: query.view === "payments" ? null : query.view,
  status: query.status,
  method: query.method,
  q: query.q,
  from: query.from,
  to: query.to,
});

/** The API's filters for the list (GET /api/payments or GET /api/payouts), without paging – also what the CSV export takes. */
export function apiFiltersFor(query: PaymentsQuery) {
  return {
    status: query.status,
    ...(query.view === "payments" ? { method: query.method } : {}),
    q: query.q,
    ...dayBounds(query.from, query.to),
  };
}

/** The API's list query for one page. */
export const apiQueryFor = (query: PaymentsQuery, limit: number) => ({ ...apiFiltersFor(query), cursor: query.cursor, limit });
