import { afterEach, describe, expect, it } from "vitest";
import { addDays, daysInRange, describeRange, monthEnd, monthStart, presetFor, presetRange, weekStart } from "../range";

// Thursday 10 December 2026.
const TODAY = "2026-12-10";

describe("day arithmetic", () => {
  it("adds days across months, years and leap days", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2026-03-01", -1)).toBe("2026-02-28");
    expect(addDays("2028-02-28", 1)).toBe("2028-02-29");
    expect(addDays(TODAY, 0)).toBe(TODAY);
  });

  it("counts both ends of a range", () => {
    expect(daysInRange({ from: TODAY, to: TODAY })).toBe(1);
    expect(daysInRange({ from: "2026-12-01", to: "2026-12-31" })).toBe(31);
    expect(daysInRange({ from: "2028-01-01", to: "2028-12-31" })).toBe(366);
  });

  it("finds the Monday of a week, also across a month end", () => {
    expect(weekStart(TODAY)).toBe("2026-12-07");
    expect(weekStart("2026-12-07")).toBe("2026-12-07"); // a Monday stays
    expect(weekStart("2026-12-13")).toBe("2026-12-07"); // a Sunday ends the week
    expect(weekStart("2026-12-02")).toBe("2026-11-30");
  });

  it("finds the first and last day of a month", () => {
    expect(monthStart(TODAY)).toBe("2026-12-01");
    expect(monthEnd(TODAY)).toBe("2026-12-31");
    expect(monthEnd("2026-02-10")).toBe("2026-02-28");
    expect(monthEnd("2028-02-10")).toBe("2028-02-29");
  });

  it("rejects text that isn't a day", () => {
    expect(() => addDays("10-12-2026", 1)).toThrow();
  });
});

describe("presets", () => {
  it("turns each preset into its dates", () => {
    expect(presetRange("today", TODAY)).toEqual({ from: TODAY, to: TODAY });
    expect(presetRange("week", TODAY)).toEqual({ from: "2026-12-07", to: "2026-12-13" });
    expect(presetRange("month", TODAY)).toEqual({ from: "2026-12-01", to: "2026-12-31" });
  });

  it("recognises a preset from its dates, and nothing else", () => {
    expect(presetFor({ from: "2026-12-07", to: "2026-12-13" }, TODAY)).toBe("week");
    expect(presetFor({ from: TODAY, to: TODAY }, TODAY)).toBe("today");
    expect(presetFor({ from: "2026-12-09", to: "2026-12-09" }, TODAY)).toBeNull();
    expect(presetFor({ from: "2026-12-01", to: "2026-12-30" }, TODAY)).toBeNull();
  });
});

describe("describeRange", () => {
  it("says a range as briefly as stays clear", () => {
    expect(describeRange({ from: TODAY, to: TODAY })).toBe("Thu 10 Dec 2026");
    expect(describeRange({ from: "2026-12-07", to: "2026-12-13" })).toBe("Mon 7 – Sun 13 Dec 2026");
    expect(describeRange({ from: "2026-11-30", to: "2026-12-06" })).toBe("Mon 30 Nov – Sun 6 Dec 2026");
    expect(describeRange({ from: "2025-12-31", to: "2026-01-02" })).toBe("Wed 31 Dec 2025 – Fri 2 Jan 2026");
  });
});

describe("whatever the server's time zone", () => {
  const original = process.env.TZ;
  afterEach(() => {
    process.env.TZ = original;
  });

  it("gives the same days in a zone behind and one ahead of UTC", () => {
    for (const zone of ["America/Los_Angeles", "Pacific/Kiritimati"]) {
      process.env.TZ = zone;
      expect(weekStart(TODAY)).toBe("2026-12-07");
      expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
      expect(describeRange({ from: TODAY, to: TODAY })).toBe("Thu 10 Dec 2026");
    }
  });
});
