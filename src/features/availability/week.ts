// Pure helpers for a person's usual week: the saved week as editable rows, and what is sent back to the API.
import type { Availability } from "@/types/api";

/** Monday first, as people read a week. The API numbers days 0 = Sunday … 6 = Saturday. */
export const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0] as const;
export const WEEKDAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"] as const;

export interface WeekRow {
  weekday: number;
  working: boolean;
  startTime: string;
  endTime: string;
}

export interface WeeklyBody {
  days: { weekday: number; isOff: boolean; startTime?: string; endTime?: string }[];
}

/** What a person with no saved week starts from when staff set one: Monday to Friday, 09:00–18:00. */
export function suggestedWeek(): WeekRow[] {
  return WEEK_ORDER.map((weekday) => ({ weekday, working: weekday >= 1 && weekday <= 5, startTime: "09:00", endTime: "18:00" }));
}

/** The saved week as rows, Monday first; the suggestion when none was saved. A day missing from the saved week is a day off. */
export function rowsFrom(availability: Pick<Availability, "weeklySet" | "weekly">): WeekRow[] {
  if (!availability.weeklySet) return suggestedWeek();
  const byDay = new Map(availability.weekly.map((day) => [day.weekday, day]));
  return WEEK_ORDER.map((weekday) => {
    const day = byDay.get(weekday);
    return { weekday, working: day ? !day.isOff : false, startTime: day?.startTime ?? "09:00", endTime: day?.endTime ?? "18:00" };
  });
}

/** The body of PUT /api/availability/people/:id/weekly. Days off carry no hours. */
export function toWeeklyBody(rows: readonly WeekRow[]): WeeklyBody {
  return {
    days: rows.map((row) =>
      row.working ? { weekday: row.weekday, isOff: false, startTime: row.startTime, endTime: row.endTime } : { weekday: row.weekday, isOff: true },
    ),
  };
}

/** A time box can't show "24:00", so the end of the day is typed as 00:00 and sent as 24:00. */
export const endToInput = (time: string): string => (time === "24:00" ? "00:00" : time);
export const endFromInput = (time: string): string => (time === "00:00" ? "24:00" : time);

/** "Any day and time (no hours set)." / "5 working days a week." */
export function weekSummary(availability: Pick<Availability, "weeklySet" | "weekly">): string {
  if (!availability.weeklySet) return "No hours are set, so this person can be given a service at any day and time.";
  const open = availability.weekly.filter((day) => !day.isOff).length;
  if (open === 0) return "No working days are set, so this person can't be given any service.";
  return `Works ${open} ${open === 1 ? "day" : "days"} a week. Services are only given inside these hours.`;
}
