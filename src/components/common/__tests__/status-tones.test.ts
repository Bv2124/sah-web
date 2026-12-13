import { describe, expect, it } from "vitest";
import { paymentStatusTone, payoutStatusTone, requestStatusTone, serviceStatusTone, toneFor } from "../status-tones";

describe("status tones", () => {
  it("covers every service status", () => {
    expect(Object.keys(serviceStatusTone).sort()).toEqual(
      ["ASSIGNED", "CANCELLED", "COMPLETED", "IN_PROGRESS", "ON_HOLD", "UNASSIGNED"].sort(),
    );
  });

  it("covers every payment status", () => {
    expect(Object.keys(paymentStatusTone).sort()).toEqual(["PAID", "PENDING", "REFUNDED", "REFUND_PENDING"].sort());
  });

  it("covers every payout and request status", () => {
    expect(Object.keys(payoutStatusTone).sort()).toEqual(["PAID", "PENDING"]);
    expect(Object.keys(requestStatusTone).sort()).toEqual(["APPROVED", "DECLINED", "PENDING"]);
    expect(requestStatusTone.DECLINED).toBe("stopped");
  });

  it("falls back for a status a newer API might add", () => {
    expect(toneFor(serviceStatusTone, "SOMETHING_NEW")).toBe("waiting");
    expect(toneFor(serviceStatusTone, null)).toBe("waiting");
    expect(toneFor(serviceStatusTone, "CANCELLED")).toBe("stopped");
  });
});
