// What the dashboard charts plot. A short range gets a group of bars per day; a long one would turn into a comb of
// hairlines, so its days are added up per week (beyond a month) or per month (beyond half a year).
import type { DayFigures } from "@/types/api";
import { formatYmd, monthEnd, monthStart, weekStart } from "./range";

export const DAILY_UP_TO_DAYS = 31;
export const WEEKLY_UP_TO_DAYS = 26 * 7;

export type BucketSize = "day" | "week" | "month";

export interface Bucket {
  /** The first and last day of the range that fall in the bucket (a range can start or end mid-week). */
  from: string;
  to: string;
  /** Short, for the axis: "Thu 10", "10 Dec", "Dec 2026". */
  tick: string;
  /** In full, for the tooltip and the table: "Thu 10 Dec", "7–13 Dec", "December 2026". */
  label: string;
  scheduled: number;
  completed: number;
  cancelled: number;
  receivedPaise: number;
  duePaise: number;
}

export const bucketSizeFor = (dayCount: number): BucketSize =>
  dayCount <= DAILY_UP_TO_DAYS ? "day" : dayCount <= WEEKLY_UP_TO_DAYS ? "week" : "month";

/** The heading of the table view's first column. */
export const BUCKET_HEADINGS: Record<BucketSize, string> = { day: "Day", week: "Week", month: "Month" };

const bucketKey = (size: BucketSize, day: string): string =>
  size === "day" ? day : size === "week" ? weekStart(day) : monthStart(day);

/** "7–13 Dec", "30 Nov – 6 Dec"; a month bucket adds the year ("1–15 Dec 2026"), or reads "December 2026" when whole. */
function spanLabel(from: string, to: string, size: BucketSize): string {
  if (size === "month" && from === monthStart(from) && to === monthEnd(from)) return formatYmd(from, "MMMM yyyy");
  const year = size === "month" ? " yyyy" : "";
  if (from === to) return formatYmd(from, `d MMM${year}`);
  return from.slice(0, 7) === to.slice(0, 7)
    ? `${formatYmd(from, "d")}–${formatYmd(to, `d MMM${year}`)}`
    : `${formatYmd(from, "d MMM")} – ${formatYmd(to, `d MMM${year}`)}`;
}

function labels(from: string, to: string, size: BucketSize, dayCount: number): Pick<Bucket, "tick" | "label"> {
  switch (size) {
    case "day":
      // Up to a week the weekday helps; a month of ticks needs the shorter "10 Dec".
      return { tick: formatYmd(from, dayCount <= 7 ? "EEE d" : "d MMM"), label: formatYmd(from, "EEE d MMM") };
    case "week":
      return { tick: formatYmd(from, "d MMM"), label: spanLabel(from, to, size) };
    case "month":
      return { tick: formatYmd(from, "MMM yyyy"), label: spanLabel(from, to, size) };
  }
}

/** The range's days (in order, as GET /api/reports/summary gives them) added up into the chart's groups. */
export function groupDays(days: readonly DayFigures[]): { size: BucketSize; buckets: Bucket[] } {
  const size = bucketSizeFor(days.length);
  const groups: { key: string; days: DayFigures[] }[] = [];
  for (const day of days) {
    const key = bucketKey(size, day.date);
    const last = groups.at(-1);
    if (last && last.key === key) last.days.push(day);
    else groups.push({ key, days: [day] });
  }

  const buckets = groups.map(({ days: inBucket }) => {
    const from = inBucket[0]!.date;
    const to = inBucket.at(-1)!.date;
    const sum = (pick: (day: DayFigures) => number) => inBucket.reduce((total, day) => total + pick(day), 0);
    return {
      from,
      to,
      ...labels(from, to, size, days.length),
      scheduled: sum((day) => day.scheduled),
      completed: sum((day) => day.completed),
      cancelled: sum((day) => day.cancelled),
      receivedPaise: sum((day) => day.receivedPaise),
      duePaise: sum((day) => day.duePaise),
    };
  });
  return { size, buckets };
}
