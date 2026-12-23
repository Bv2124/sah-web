import { describe, expect, it } from "vitest";
import { cancellationLines } from "../money-lines";

describe("cancellationLines", () => {
  it("says nothing for an ordinary payment, or an older answer without the figures", () => {
    expect(cancellationLines({ status: "PAID" })).toEqual([]);
    expect(cancellationLines({ status: "PAID", cancellationFeePaise: 0, refundAmountPaise: null })).toEqual([]);
  });

  it("names the fee and the refund still to come, in rupees", () => {
    expect(cancellationLines({ status: "REFUND_PENDING", cancellationFeePaise: 25000, refundAmountPaise: 75000 })).toEqual([
      "Cancellation fee ₹250.00",
      "₹750.00 to be refunded",
    ]);
  });

  it("says refunded once it is recorded, with the reference", () => {
    expect(cancellationLines({ status: "REFUNDED", cancellationFeePaise: 0, refundAmountPaise: 100000, refundReference: "UPI 4021" })).toEqual([
      "₹1,000.00 refunded",
      "Refund reference: UPI 4021",
    ]);
  });

  it("shows a fee that is still to be paid, and no refund line", () => {
    expect(cancellationLines({ status: "PENDING", cancellationFeePaise: 1250050, refundAmountPaise: null })).toEqual(["Cancellation fee ₹12,500.50"]);
    expect(cancellationLines({ status: "PAID", cancellationFeePaise: 100000, refundAmountPaise: 0 })).toEqual(["Cancellation fee ₹1,000.00"]);
  });
});
