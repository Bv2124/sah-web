import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api-error";

const api = vi.hoisted(() => ({ apiPost: vi.fn() }));
const session = vi.hoisted(() => ({ requireStaff: vi.fn() }));
vi.mock("@/lib/api", () => api);
vi.mock("@/lib/session", () => session);

import { markCashAction, markPayoutPaidAction, markRefundedAction } from "../actions";
import { apiQueryFor, isFiltered, listParams, parsePaymentsQuery } from "../query";

const meta = {
  paymentStatuses: ["PENDING", "PAID", "REFUND_PENDING", "REFUNDED"].map((value) => ({ value, label: value })),
  payoutStatuses: ["PENDING", "PAID"].map((value) => ({ value, label: value })),
  paymentMethods: ["RAZORPAY", "CASH"].map((value) => ({ value, label: value })),
};

beforeEach(() => {
  session.requireStaff.mockResolvedValue({ id: "staff-1", role: "COORDINATOR" });
});

describe("payments page address", () => {
  it("opens on client payments with no filters", () => {
    const query = parsePaymentsQuery({}, meta);
    expect(query).toMatchObject({ view: "payments", status: undefined, method: undefined });
    expect(isFiltered(query)).toBe(false);
  });

  it("keeps a status only if that list has it", () => {
    expect(parsePaymentsQuery({ status: "REFUND_PENDING" }, meta).status).toBe("REFUND_PENDING");
    expect(parsePaymentsQuery({ view: "payouts", status: "REFUND_PENDING" }, meta).status).toBeUndefined();
    expect(parsePaymentsQuery({ view: "payouts", status: "PAID" }, meta).status).toBe("PAID");
  });

  it("uses the payment method for payments only", () => {
    expect(parsePaymentsQuery({ method: "CASH" }, meta).method).toBe("CASH");
    expect(parsePaymentsQuery({ method: "CHEQUE" }, meta).method).toBeUndefined();
    const payouts = parsePaymentsQuery({ view: "payouts", method: "CASH" }, meta);
    expect(payouts.method).toBeUndefined();
    expect(apiQueryFor(payouts, 20)).not.toHaveProperty("method");
  });

  it("builds the API query with India's day bounds", () => {
    expect(apiQueryFor(parsePaymentsQuery({ status: "PENDING", q: "sah-12", from: "2026-12-10", to: "2026-12-10" }, meta), 20)).toEqual({
      status: "PENDING",
      method: undefined,
      q: "sah-12",
      from: "2026-12-09T18:30:00.000Z",
      to: "2026-12-10T18:29:59.999Z",
      cursor: undefined,
      limit: 20,
    });
  });

  it("keeps the filters in links, without the page or the defaults", () => {
    expect(listParams(parsePaymentsQuery({ view: "payouts", status: "PENDING", cursor: "c1" }, meta))).toEqual({
      view: "payouts",
      status: "PENDING",
      method: undefined,
      q: undefined,
      from: undefined,
      to: undefined,
    });
  });
});

describe("recording what happened outside the app", () => {
  it("calls the staff endpoints", async () => {
    api.apiPost.mockResolvedValue({ id: "x" });
    await markCashAction("s1");
    expect(api.apiPost).toHaveBeenLastCalledWith("/payments/s1/mark-cash", {});
    await markRefundedAction("s1");
    expect(api.apiPost).toHaveBeenLastCalledWith("/payments/s1/mark-refunded", {});
    await markPayoutPaidAction("p/1");
    expect(api.apiPost).toHaveBeenLastCalledWith("/payouts/p%2F1/mark-paid", {});
  });

  it("sends the refund reference when there is one, tidied, and nothing when it is blank", async () => {
    api.apiPost.mockResolvedValue({ id: "x" });
    await markRefundedAction("s1", "  UPI 4021 5566  ");
    expect(api.apiPost).toHaveBeenLastCalledWith("/payments/s1/mark-refunded", { reference: "UPI 4021 5566" });
    await markRefundedAction("s1", "   ");
    expect(api.apiPost).toHaveBeenLastCalledWith("/payments/s1/mark-refunded", {});
    await markRefundedAction("s1", undefined);
    expect(api.apiPost).toHaveBeenLastCalledWith("/payments/s1/mark-refunded", {});
  });

  it("refuses a reference over 100 characters, naming the field", async () => {
    api.apiPost.mockClear();
    const result = await markRefundedAction("s1", "x".repeat(101));
    expect(result).toMatchObject({ ok: false, error: { code: "VALIDATION_ERROR", fields: { reference: "Use 100 characters or fewer." } } });
    expect(api.apiPost).not.toHaveBeenCalled();
  });

  it("refuses a missing id before calling the API", async () => {
    for (const bad of ["", null, 5]) expect((await markCashAction(bad)).ok).toBe(false);
    expect(api.apiPost).not.toHaveBeenCalled();
  });

  it("passes 'the client hasn't paid yet' on in the API's own words (no list of known codes swallows it)", async () => {
    api.apiPost.mockRejectedValue(new ApiError(422, "PAYMENT_NOT_RECEIVED", "The client hasn't paid for this service yet, so this payout can't be marked paid."));
    expect(await markPayoutPaidAction("p1")).toEqual({
      ok: false,
      error: { code: "PAYMENT_NOT_RECEIVED", message: "The client hasn't paid for this service yet, so this payout can't be marked paid." },
    });
  });

  it("passes a refusal on in the API's words", async () => {
    api.apiPost.mockRejectedValue(new ApiError(409, "PAYMENT_NOT_ALLOWED", "This payment is already marked paid."));
    expect(await markCashAction("s1")).toEqual({ ok: false, error: { code: "PAYMENT_NOT_ALLOWED", message: "This payment is already marked paid." } });
  });
});
