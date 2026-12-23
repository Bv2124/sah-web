// @vitest-environment jsdom
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const actions = vi.hoisted(() => ({ markCashAction: vi.fn(), markRefundedAction: vi.fn(), markPayoutPaidAction: vi.fn() }));
vi.mock("../actions", () => actions);
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock("next/link", () => ({ default: ({ href, children, ...rest }: { href: string; children: ReactNode }) => <a href={href} {...rest}>{children}</a> }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn() } }));

import { PaymentCard } from "@/features/services/components/payment-card";
import type { PaymentItem, PayoutItem } from "@/types/api";
import { MarkRefundedButton } from "../components/payment-buttons";
import { PaymentsTable, PayoutsTable } from "../components/payments-table";

const labels = (...values: string[]) => values.map((value) => ({ value, label: value.replace("_", " ").toLowerCase() }));
const meta = {
  serviceTypes: labels("HOUSEHOLD"),
  serviceStatuses: labels("CANCELLED", "COMPLETED"),
  paymentStatuses: labels("PENDING", "PAID", "REFUND_PENDING", "REFUNDED"),
  paymentModes: labels("PAY_BEFORE", "PAY_AFTER"),
  paymentMethods: labels("RAZORPAY", "CASH"),
  payoutStatuses: labels("PENDING", "PAID"),
};
const service = { id: "s1", code: "SAH-000012", type: "HOUSEHOLD", status: "CANCELLED", paymentMode: "PAY_BEFORE", startAt: "2026-12-10T05:00:00.000Z", endAt: "2026-12-10T07:00:00.000Z", client: { id: "c1", name: "Meera" } } as const;
const payment: PaymentItem = {
  id: "p1",
  amountPaise: 100000,
  status: "REFUND_PENDING",
  method: "RAZORPAY",
  paidAt: "2026-12-09T05:00:00.000Z",
  refundedAt: null,
  canPay: false,
  canMarkCash: false,
  canMarkRefunded: true,
  cancellationFeePaise: 25000,
  refundAmountPaise: 75000,
  refundReference: null,
  service,
};
const payout = (overrides: Partial<PayoutItem> = {}): PayoutItem => ({
  id: "o1",
  amountPaise: 17500,
  status: "PENDING",
  paidAt: null,
  createdAt: "2026-12-10T08:00:00.000Z",
  canMarkPaid: true,
  statusNote: null,
  technician: { id: "t1", name: "Asha" },
  service: { id: "s1", code: "SAH-000012", type: "HOUSEHOLD", status: "COMPLETED", startAt: service.startAt, endAt: service.endAt },
  ...overrides,
});

beforeEach(() => {
  actions.markRefundedAction.mockResolvedValue({ ok: true, data: {} });
});
afterEach(cleanup);

describe("Mark refund as sent", () => {
  it("opens a small dialog and sends the reference typed, if any", async () => {
    render(<MarkRefundedButton serviceId="s1" code="SAH-000012" amountPaise={75000} />);
    await userEvent.click(screen.getByRole("button", { name: /mark refund as sent/i }));
    expect(screen.getByText(/Mark the refund of ₹750\.00 for SAH-000012 as sent\?/)).toBeTruthy();
    await userEvent.type(screen.getByLabelText("Reference (UPI/bank ref, optional)"), "UPI 4021 5566");
    await userEvent.click(screen.getByRole("button", { name: "Mark as refunded" }));
    await waitFor(() => expect(actions.markRefundedAction).toHaveBeenCalledWith("s1", "UPI 4021 5566"));
  });

  it("works without a reference", async () => {
    render(<MarkRefundedButton serviceId="s1" code="SAH-000012" amountPaise={75000} />);
    await userEvent.click(screen.getByRole("button", { name: /mark refund as sent/i }));
    await userEvent.click(screen.getByRole("button", { name: "Mark as refunded" }));
    await waitFor(() => expect(actions.markRefundedAction).toHaveBeenCalledWith("s1", ""));
  });

  it("keeps the dialog open and shows the API's reason", async () => {
    actions.markRefundedAction.mockResolvedValue({ ok: false, error: { code: "PAYMENT_NOT_ALLOWED", message: "This refund is already recorded." } });
    render(<MarkRefundedButton serviceId="s1" code="SAH-000012" amountPaise={75000} />);
    await userEvent.click(screen.getByRole("button", { name: /mark refund as sent/i }));
    await userEvent.click(screen.getByRole("button", { name: "Mark as refunded" }));
    expect(await screen.findByText("This refund is already recorded.")).toBeTruthy();
  });
});

describe("Payments list", () => {
  it("shows the cancellation fee and the refund still to be paid, and the refund button for what goes back", () => {
    render(<PaymentsTable items={[payment]} meta={meta} />);
    expect(screen.getByText("Cancellation fee ₹250.00")).toBeTruthy();
    expect(screen.getByText("₹750.00 to be refunded")).toBeTruthy();
    expect(screen.getByRole("button", { name: /mark refund as sent/i })).toBeTruthy();
  });

  it("shows 'refunded' and the reference once recorded", () => {
    render(<PaymentsTable items={[{ ...payment, status: "REFUNDED", refundedAt: "2026-12-11T05:00:00.000Z", canMarkRefunded: false, refundReference: "UPI 4021" }]} meta={meta} />);
    expect(screen.getByText("₹750.00 refunded")).toBeTruthy();
    expect(screen.getByText("Refund reference: UPI 4021")).toBeTruthy();
  });

  it("offers 'Record cash payment' for a cancellation fee still owed, as the API says", () => {
    render(<PaymentsTable items={[{ ...payment, status: "PENDING", amountPaise: 25000, refundAmountPaise: null, canMarkCash: true, canMarkRefunded: false }]} meta={meta} />);
    expect(screen.getByRole("button", { name: /record cash payment/i })).toBeTruthy();
    expect(screen.getByText("Cancellation fee ₹250.00")).toBeTruthy();
  });
});

describe("Payouts", () => {
  it("keeps 'Mark paid' switched off, with the reason beside it, until the client's payment is in", () => {
    render(<PayoutsTable items={[payout({ canMarkPaid: false, statusNote: "Waiting for the client's payment" })]} meta={meta} />);
    expect((screen.getByRole("button", { name: /mark paid/i }) as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByText("Waiting for the client's payment")).toBeTruthy();
  });

  it("lets staff mark it paid when the API says they can", () => {
    render(<PayoutsTable items={[payout()]} meta={meta} />);
    expect((screen.getByRole("button", { name: /mark paid/i }) as HTMLButtonElement).disabled).toBe(false);
  });

  it("shows no button for a payout that is already paid", () => {
    render(<PayoutsTable items={[payout({ status: "PAID", paidAt: "2026-12-11T05:00:00.000Z", canMarkPaid: false })]} meta={meta} />);
    expect(screen.queryByRole("button", { name: /mark paid/i })).toBeNull();
  });
});

describe("Payment card on a service", () => {
  const detail = { id: "s1", code: "SAH-000012", status: "CANCELLED", paymentMode: "PAY_BEFORE", payment: { ...payment, canMarkCash: false } } as const;

  it("shows the fee, the refund to come and the payout's waiting note", () => {
    render(<PaymentCard service={detail} payouts={[payout({ canMarkPaid: false, statusNote: "Waiting for the client's payment" })]} meta={meta} />);
    expect(screen.getByText("Cancellation fee ₹250.00")).toBeTruthy();
    expect(screen.getByText("₹750.00 to be refunded")).toBeTruthy();
    const note = screen.getByText("Waiting for the client's payment");
    expect(within(note.closest("li") as HTMLElement).getByRole("button", { name: /mark paid/i }).hasAttribute("disabled")).toBe(true);
  });

  it("says the client still owes a pending cancellation fee", () => {
    render(
      <PaymentCard
        service={{ ...detail, payment: { ...detail.payment, status: "PENDING", amountPaise: 25000, refundAmountPaise: null, canMarkCash: true, canMarkRefunded: false } }}
        payouts={[]}
        meta={meta}
      />,
    );
    expect(screen.getByText(/still owes the cancellation fee/)).toBeTruthy();
    expect(screen.getByRole("button", { name: /record cash payment/i })).toBeTruthy();
  });
});
