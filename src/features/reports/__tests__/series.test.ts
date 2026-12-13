import { describe, expect, it } from "vitest";
import type { DayFigures } from "@/types/api";
import { addDays } from "../range";
import { bucketSizeFor, groupDays } from "../series";

/** `count` days from `from`; each day scheduled 1, completed 2, cancelled 3, ₹10 received and ₹20 due. */
function days(from: string, count: number): DayFigures[] {
  return Array.from({ length: count }, (_, index) => ({
    date: addDays(from, index),
    scheduled: 1,
    completed: 2,
    cancelled: 3,
    receivedPaise: 1_000,
    duePaise: 2_000,
  }));
}

describe("bucketSizeFor", () => {
  it("shows days up to a month, weeks up to half a year, then months", () => {
    expect(bucketSizeFor(1)).toBe("day");
    expect(bucketSizeFor(31)).toBe("day");
    expect(bucketSizeFor(32)).toBe("week");
    expect(bucketSizeFor(182)).toBe("week");
    expect(bucketSizeFor(183)).toBe("month");
    expect(bucketSizeFor(366)).toBe("month");
  });
});

describe("groupDays", () => {
  it("keeps one bar group per day for a week, named by weekday", () => {
    const { size, buckets } = groupDays(days("2026-12-07", 7));
    expect(size).toBe("day");
    expect(buckets).toHaveLength(7);
    expect(buckets[0]).toEqual({
      from: "2026-12-07",
      to: "2026-12-07",
      tick: "Mon 7",
      label: "Mon 7 Dec",
      scheduled: 1,
      completed: 2,
      cancelled: 3,
      receivedPaise: 1_000,
      duePaise: 2_000,
    });
  });

  it("uses the shorter day name when a month of days shares the axis", () => {
    const { buckets } = groupDays(days("2026-12-01", 31));
    expect(buckets.map((bucket) => bucket.tick).slice(0, 2)).toEqual(["1 Dec", "2 Dec"]);
    expect(buckets[0]!.label).toBe("Tue 1 Dec");
  });

  it("adds a longer range up per week, keeping the part-weeks at either end", () => {
    // Wednesday 2 December 2026 to Thursday 7 January 2027: 37 days.
    const { size, buckets } = groupDays(days("2026-12-02", 37));
    expect(size).toBe("week");
    expect(buckets[0]).toMatchObject({ from: "2026-12-02", to: "2026-12-06", tick: "2 Dec", label: "2–6 Dec", scheduled: 5, duePaise: 10_000 });
    expect(buckets[1]).toMatchObject({ from: "2026-12-07", to: "2026-12-13", label: "7–13 Dec", completed: 14 });
    expect(buckets.find((bucket) => bucket.from === "2026-12-28")).toMatchObject({ label: "28 Dec – 3 Jan" });
    expect(buckets.at(-1)).toMatchObject({ from: "2027-01-04", to: "2027-01-07", label: "4–7 Jan", cancelled: 12 });
    expect(buckets.reduce((total, bucket) => total + bucket.scheduled, 0)).toBe(37);
  });

  it("adds a half-year or more up per month, naming whole months in full", () => {
    // 15 June 2026 to 14 June 2027: 365 days.
    const { size, buckets } = groupDays(days("2026-06-15", 365));
    expect(size).toBe("month");
    expect(buckets).toHaveLength(13);
    expect(buckets[0]).toMatchObject({ tick: "Jun 2026", label: "15–30 Jun 2026", scheduled: 16 });
    expect(buckets[1]).toMatchObject({ tick: "Jul 2026", label: "July 2026", receivedPaise: 31_000 });
    expect(buckets.at(-1)).toMatchObject({ tick: "Jun 2027", label: "1–14 Jun 2027", scheduled: 14 });
  });

  it("gives nothing for no days", () => {
    expect(groupDays([])).toEqual({ size: "day", buckets: [] });
  });
});
