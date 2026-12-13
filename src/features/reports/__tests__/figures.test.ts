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
