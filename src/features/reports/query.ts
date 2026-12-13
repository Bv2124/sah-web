import { z } from "zod";
import { firstParam, optionalDay } from "@/lib/query-params";
import { MAX_RANGE_DAYS, PRESET_KEYS, RANGE_PRESETS, addDays, daysInRange, formatYmd, presetFor, presetRange, type DayRange, type RangePreset } from "./range";

// The address of the dashboard: a preset (?range=week – it follows the calendar, so a bookmark of "This week" stays
// current) or chosen dates (?from=2026-12-01&to=2026-12-10). Nothing in the address can break the page: what can't be
// read falls back to today.

export interface DashboardQuery {
  range: DayRange;
  /** The preset the dates amount to, if any – highlighted in the picker and used in the card labels. */
  preset: RangePreset | null;
  /** The dates asked for covered more than MAX_RANGE_DAYS, so the range was cut short (the page says so). */
  shortened: boolean;
}

const presetParam = z.enum(PRESET_KEYS).catch("today");

/** `today` is today's date in India ("YYYY-MM-DD"), passed in so the result never depends on the clock. */
export function parseDashboardQuery(params: Record<string, string | string[] | undefined>, today: string): DashboardQuery {
  const from = optionalDay.parse(firstParam(params["from"]));
  const to = optionalDay.parse(firstParam(params["to"]));

  if (!from && !to) {
    const preset = presetParam.parse(firstParam(params["range"]));
    return { range: presetRange(preset, today), preset, shortened: false };
  }

  // One date alone is that single day (as in the API). Dates typed the wrong way round are simply put in order.
  let start = from ?? to!;
  let end = to ?? from!;
  if (start > end) [start, end] = [end, start];

  const shortened = daysInRange({ from: start, to: end }) > MAX_RANGE_DAYS;
  if (shortened) end = addDays(start, MAX_RANGE_DAYS - 1);

  const range = { from: start, to: end };
  return { range, preset: presetFor(range, today), shortened };
}

/** The address of a preset. Today is the default, so it needs no parameter. */
export const presetHref = (preset: RangePreset): string => (preset === "today" ? "/dashboard" : `/dashboard?range=${preset}`);

/**
 * How a card's label ends: "today", "this week", "this month", "on Wed 9 Dec" or "in this period" –
 * so it reads "Scheduled today" (docs/SPEC.md §12) or "Completed on Wed 9 Dec".
 */
export function periodWords(query: DashboardQuery): string {
  const preset = RANGE_PRESETS.find((candidate) => candidate.key === query.preset);
  if (preset) return preset.period;
  return query.range.from === query.range.to ? `on ${formatYmd(query.range.from, "EEE d MMM")}` : "in this period";
}
