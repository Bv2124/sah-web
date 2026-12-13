import { describe, expect, it } from "vitest";
import { formatDateTime, formatDateTimeLong, formatDuration, formatRange, formatRupees, instantFromLocalInput } from "../format";

describe("formatRupees", () => {
  it.each([
    [0, "₹0.00"],
    [5, "₹0.05"],
    [100, "₹1.00"],
    [123400, "₹1,234.00"],
    [123456789, "₹12,34,567.89"],
    [100000, "₹1,000.00"],
    [10000000, "₹1,00,000.00"],
    [12345678900, "₹12,34,56,789.00"],
    [-250050, "-₹2,500.50"],
  ])("%i paise is %s", (paise, text) => {
    expect(formatRupees(paise)).toBe(text);
  });

  it("rounds a stray fraction to whole paise", () => {
    expect(formatRupees(99.6)).toBe("₹1.00");
  });
});

describe("times in Asia/Kolkata", () => {
  // 2026-12-08T08:30:00Z is 14:00 in India (UTC+5:30).
  const start = "2026-12-08T08:30:00.000Z";
  const end = "2026-12-08T10:30:00.000Z";

  it("shows 24-hour clock time in India, not UTC", () => {
    expect(formatDateTime(start)).toBe("Tue 8 Dec, 14:00");
    expect(formatDateTimeLong(start)).toBe("Tue 8 Dec 2026, 14:00");
  });

  it("shows a visit on one day as a range", () => {
    expect(formatRange(start, end)).toBe("Tue 8 Dec, 14:00–16:00");
  });

  it("names both days when a visit passes midnight in India", () => {
    // 22:00 → 02:00 India time.
    expect(formatRange("2026-12-08T16:30:00.000Z", "2026-12-08T20:30:00.000Z")).toBe("Tue 8 Dec, 22:00 – Wed 9 Dec, 02:00");
  });

  it("uses the Indian calendar day, not the UTC one", () => {
    // 23:30 UTC on the 8th is already 05:00 on the 9th in India.
    expect(formatDateTime("2026-12-08T23:30:00.000Z")).toBe("Wed 9 Dec, 05:00");
  });
});

describe("formatDuration", () => {
  it.each([
    [5, "5 min"],
    [45, "45 min"],
    [60, "1 h"],
    [90, "1 h 30 min"],
    [120, "2 h"],
    [600, "10 h"],
    [0, "0 min"],
  ])("%i minutes is %s", (minutes, text) => {
    expect(formatDuration(minutes)).toBe(text);
  });
});

describe("instantFromLocalInput", () => {
  it("reads a typed date and time as India time, whatever the browser's time zone", () => {
    // 10:00 in India is 04:30 UTC.
    expect(instantFromLocalInput("2026-12-10T10:00")).toBe("2026-12-10T04:30:00.000Z");
    expect(instantFromLocalInput("2026-12-10T00:00")).toBe("2026-12-09T18:30:00.000Z");
  });

  it("gives back a time that reads the same in India", () => {
    const instant = instantFromLocalInput("2026-12-10T23:45");
    expect(instant).not.toBeNull();
    expect(formatDateTime(instant!)).toBe("Thu 10 Dec, 23:45");
  });

  it("refuses anything that isn't a real date and time – without quietly moving it", () => {
    for (const bad of ["", "tomorrow", "2026-12-10", "2026-12-10T10:00:00", "2026-02-31T10:00", "2026-13-01T10:00", "2026-12-10T25:00", "2026-12-10 10:00"]) {
      expect(instantFromLocalInput(bad), bad).toBeNull();
    }
  });
});
