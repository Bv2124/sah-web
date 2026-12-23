import { describe, expect, it } from "vitest";
import { nowFigures, rangeFigures } from "../figures";

const summary = {
  scheduled: 12,
  completed: 1,
  cancelled: 0,
  received: { count: 1, amountPaise: 123_450 },
  inProgressNow: 2,
  pendingNow: 1234,
  stillDue: { count: 3, amountPaise: 1_234_567_800 },
};

describe("rangeFigures", () => {
  it("names every figure for the period, as in the spec", () => {
    const figures = rangeFigures(summary, "today");
    expect(figures.map((figure) => figure.label)).toEqual(["Scheduled today", "Completed today", "Cancelled today", "Payments received today"]);
    expect(figures.map((figure) => figure.value)).toEqual(["12", "1", "0", "₹1,234.50"]);
    expect(figures[3]!.detail).toBe("from 1 payment");
    expect(figures[0]!.hint).toBe("Booked to start today. Cancelled services don't count.");
  });

  it("shows Refunded and Net received next to Received when the API sends them, in words", () => {
    const figures = rangeFigures({ ...summary, refundedPaise: 75_000, netReceivedPaise: 1_234_567 }, "today");
    expect(figures.map((figure) => figure.label)).toEqual([
      "Scheduled today",
      "Completed today",
      "Cancelled today",
      "Payments received today",
      "Refunded today",
      "Net received today",
    ]);
    expect(figures.slice(4).map((figure) => figure.value)).toEqual(["₹750.00", "₹12,345.67"]);
  });

  it("shows ₹0.00 refunded, and copes when only one of the new numbers (or none) arrives", () => {
    expect(rangeFigures({ ...summary, refundedPaise: 0 }, "today").map((figure) => [figure.label, figure.value]).slice(4)).toEqual([["Refunded today", "₹0.00"]]);
    expect(rangeFigures({ ...summary, netReceivedPaise: 5 }, "today").map((figure) => figure.label).slice(4)).toEqual(["Net received today"]);
    expect(rangeFigures(summary, "today")).toHaveLength(4);
  });

  it("follows the chosen period", () => {
    expect(rangeFigures(summary, "on Wed 9 Dec")[1]!.label).toBe("Completed on Wed 9 Dec");
  });
});

describe("nowFigures", () => {
  it("shows this moment's figures with Indian digit grouping", () => {
    const figures = nowFigures(summary);
    expect(figures.map((figure) => figure.label)).toEqual(["In progress now", "Pending", "Payments pending"]);
    expect(figures.map((figure) => figure.value)).toEqual(["2", "1,234", "₹1,23,45,678.00"]);
    expect(figures[2]!.detail).toBe("for 3 services");
  });
});
