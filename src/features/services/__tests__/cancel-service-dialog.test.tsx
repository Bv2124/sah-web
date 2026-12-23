// @vitest-environment jsdom
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const actions = vi.hoisted(() => ({ cancelServiceAction: vi.fn(), cancelPreviewAction: vi.fn() }));
vi.mock("../actions", () => actions);
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn() } }));

// Radix's checkbox measures itself with ResizeObserver, which jsdom doesn't have.
globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
};

import { CancelServiceDialog } from "../components/cancel-service-dialog";

const reasons = [
  { value: "CHANGE_OF_PLANS", label: "Change of plans", noteRequired: false },
  { value: "HEALTH_OR_EMERGENCY", label: "Health or emergency", noteRequired: false },
  { value: "OTHER", label: "Other", noteRequired: true },
];

const free = { feePaise: 0, refundPaise: 100000, amountPaise: 100000, freeUntil: "2026-12-10T05:00:00.000Z", message: "Cancelling is free. ₹1,000.00 will be refunded." };
const withFee = {
  feePaise: 25000,
  refundPaise: 75000,
  amountPaise: 100000,
  freeUntil: null,
  message: "A cancellation fee of ₹250.00 applies because the visit is less than 24 hours away. ₹750.00 will be refunded.",
};

async function openDialog() {
  render(<CancelServiceDialog serviceId="s1" code="SAH-000012" cancelReasons={reasons} />);
  await userEvent.click(screen.getByRole("button", { name: "Cancel service" }));
}

beforeEach(() => {
  actions.cancelPreviewAction.mockResolvedValue({ ok: true, data: free });
  actions.cancelServiceAction.mockResolvedValue({ ok: true, data: {} });
});
afterEach(cleanup);

describe("CancelServiceDialog", () => {
  it("shows what cancelling costs before anything is confirmed, with a fee box that starts unticked", async () => {
    await openDialog();
    expect(await screen.findByText("Cancelling is free. ₹1,000.00 will be refunded.")).toBeTruthy();
    expect(screen.getByText("No cancellation fee.")).toBeTruthy();
    expect(screen.getByText("₹1,000.00 will be refunded to the client.")).toBeTruthy();
    expect(actions.cancelPreviewAction).toHaveBeenCalledWith("s1", {});
    const box = screen.getByRole("checkbox", { name: "Charge the cancellation fee" });
    expect(box.getAttribute("aria-checked")).toBe("false");
    expect(screen.getByText(/untick to waive it/)).toBeTruthy();
  });

  it("asks again when the reason changes, and shows the API's answer for it", async () => {
    await openDialog();
    await screen.findByText(free.message);
    actions.cancelPreviewAction.mockResolvedValue({ ok: true, data: { ...free, feePaise: 0, message: "No fee for an emergency." } });
    await userEvent.selectOptions(screen.getByLabelText("Reason"), "HEALTH_OR_EMERGENCY");
    expect(await screen.findByText("No fee for an emergency.")).toBeTruthy();
    expect(actions.cancelPreviewAction).toHaveBeenLastCalledWith("s1", { reason: "HEALTH_OR_EMERGENCY" });
  });

  it("asks again when the fee box is ticked and shows the fee and the refund in rupees", async () => {
    await openDialog();
    await screen.findByText(free.message);
    actions.cancelPreviewAction.mockResolvedValue({ ok: true, data: withFee });
    await userEvent.click(screen.getByRole("checkbox", { name: "Charge the cancellation fee" }));
    expect(await screen.findByText(withFee.message)).toBeTruthy();
    expect(screen.getByText("Cancellation fee: ₹250.00")).toBeTruthy();
    expect(screen.getByText("₹750.00 will be refunded to the client.")).toBeTruthy();
    expect(actions.cancelPreviewAction).toHaveBeenLastCalledWith("s1", { applyFee: true });
  });

  it("cancels without applyFee unless the box is ticked", async () => {
    await openDialog();
    await screen.findByText(free.message);
    await userEvent.selectOptions(screen.getByLabelText("Reason"), "CHANGE_OF_PLANS");
    await screen.findByText(free.message);
    await userEvent.click(screen.getByRole("button", { name: "Cancel the service" }));
    await waitFor(() => expect(actions.cancelServiceAction).toHaveBeenCalledTimes(1));
    expect(actions.cancelServiceAction).toHaveBeenCalledWith("s1", { cancelReason: "CHANGE_OF_PLANS", cancelNote: "", applyFee: false });
  });

  it("sends applyFee: true when the box is ticked", async () => {
    actions.cancelPreviewAction.mockResolvedValue({ ok: true, data: withFee });
    await openDialog();
    await screen.findByText(withFee.message);
    await userEvent.selectOptions(screen.getByLabelText("Reason"), "CHANGE_OF_PLANS");
    await userEvent.click(screen.getByRole("checkbox", { name: "Charge the cancellation fee" }));
    await screen.findByText(withFee.message);
    await userEvent.click(screen.getByRole("button", { name: "Cancel the service" }));
    await waitFor(() => expect(actions.cancelServiceAction).toHaveBeenCalledWith("s1", expect.objectContaining({ cancelReason: "CHANGE_OF_PLANS", applyFee: true })));
  });

  it("shows why a preview can't be made, in the API's words", async () => {
    actions.cancelPreviewAction.mockResolvedValue({ ok: false, error: { code: "INVALID_STATUS", message: "This service can't be cancelled any more." } });
    await openDialog();
    expect(await screen.findByText("This service can't be cancelled any more.")).toBeTruthy();
  });
});
