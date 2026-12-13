// The dashboard's date ranges. A day is a calendar day in India, written "YYYY-MM-DD" – what the API's `from` and `to`
// take (docs/API.md). The arithmetic works on those strings through UTC dates, so it gives the same answer whatever time
// zone the server or the browser runs in.
import { formatInTimeZone } from "date-fns-tz";

/** The longest range the API reports on at once (docs/API.md). */
export const MAX_RANGE_DAYS = 366;

/** Both days included. */
export interface DayRange {
  from: string;
  to: string;
}

const MS_PER_DAY = 86_400_000;
const YMD = /^(\d{4})-(\d{2})-(\d{2})$/;

/** "2026-12-10" → that date at 00:00 UTC: a fixed point to count days from, not an instant in India. */
function utcDate(ymd: string): Date {
  const match = YMD.exec(ymd);
  if (!match) throw new Error(`Not a YYYY-MM-DD day: ${ymd}`);
  return new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
}

const dayOf = (date: Date): string => date.toISOString().slice(0, 10);

export const addDays = (ymd: string, days: number): string => dayOf(new Date(utcDate(ymd).getTime() + days * MS_PER_DAY));

/** How many days the range covers, both ends included: one day → 1. */
export const daysInRange = ({ from, to }: DayRange): number => Math.round((utcDate(to).getTime() - utcDate(from).getTime()) / MS_PER_DAY) + 1;

/** The Monday of the day's week (weeks run Monday to Sunday). */
export function weekStart(ymd: string): string {
  const weekday = (utcDate(ymd).getUTCDay() + 6) % 7; // Monday 0 … Sunday 6
  return addDays(ymd, -weekday);
}

export const monthStart = (ymd: string): string => `${ymd.slice(0, 7)}-01`;

export function monthEnd(ymd: string): string {
  const first = utcDate(monthStart(ymd));
  return dayOf(new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)));
}

/** Formats a "YYYY-MM-DD" day with a date-fns pattern, e.g. "EEE d MMM" → "Thu 10 Dec". */
export const formatYmd = (ymd: string, pattern: string): string => formatInTimeZone(utcDate(ymd), "UTC", pattern);

/** The quick choices above the dashboard. `period` finishes a card's label: "Scheduled today", "Completed this week". */
export const RANGE_PRESETS = [
  { key: "today", label: "Today", period: "today" },
  { key: "week", label: "This week", period: "this week" },
  { key: "month", label: "This month", period: "this month" },
] as const;

export type RangePreset = (typeof RANGE_PRESETS)[number]["key"];
export const PRESET_KEYS = RANGE_PRESETS.map((preset) => preset.key) as [RangePreset, ...RangePreset[]];

export function presetRange(preset: RangePreset, today: string): DayRange {
  switch (preset) {
    case "today":
      return { from: today, to: today };
    case "week": {
      const from = weekStart(today);
      return { from, to: addDays(from, 6) };
    }
    case "month":
      return { from: monthStart(today), to: monthEnd(today) };
  }
}

/** The preset these dates amount to, if any – so "This week" stays highlighted when someone types the same dates. */
export function presetFor(range: DayRange, today: string): RangePreset | null {
  const match = RANGE_PRESETS.find(({ key }) => {
    const preset = presetRange(key, today);
    return preset.from === range.from && preset.to === range.to;
  });
  return match?.key ?? null;
}

/**
 * The range in words, as short as stays clear: "Thu 10 Dec 2026", "Mon 7 – Sun 13 Dec 2026",
 * "Mon 30 Nov – Sun 6 Dec 2026", "Wed 31 Dec 2025 – Fri 2 Jan 2026".
 */
export function describeRange({ from, to }: DayRange): string {
  if (from === to) return formatYmd(from, "EEE d MMM yyyy");
  const end = formatYmd(to, "EEE d MMM yyyy");
  if (from.slice(0, 7) === to.slice(0, 7)) return `${formatYmd(from, "EEE d")} – ${end}`;
  if (from.slice(0, 4) === to.slice(0, 4)) return `${formatYmd(from, "EEE d MMM")} – ${end}`;
  return `${formatYmd(from, "EEE d MMM yyyy")} – ${end}`;
}
