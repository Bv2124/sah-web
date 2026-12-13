// How the portal shows money and times (web/CLAUDE.md): rupees as ₹1,234.00, times in Asia/Kolkata (24-hour, like the app).
import { formatInTimeZone, fromZonedTime } from "date-fns-tz";

export const APP_TIMEZONE = "Asia/Kolkata";

/** Indian digit grouping: the last three digits, then pairs – "1234567" → "12,34,567". */
function groupIndian(digits: string): string {
  if (digits.length <= 3) return digits;
  const head = digits.slice(0, -3).replace(/\B(?=(\d{2})+(?!\d))/g, ",");
  return `${head},${digits.slice(-3)}`;
}

/** Integer paise → "₹1,234.00", with Indian grouping (₹12,34,567.89). Money is whole paise everywhere in the code and the database. */
export function formatRupees(paise: number): string {
  const negative = paise < 0;
  const abs = Math.abs(Math.round(paise));
  const rupees = groupIndian(String(Math.floor(abs / 100)));
  const rest = String(abs % 100).padStart(2, "0");
  return `${negative ? "-" : ""}₹${rupees}.${rest}`;
}

const inZone = (iso: string, pattern: string) => formatInTimeZone(iso, APP_TIMEZONE, pattern);

/** "Tue 9 Dec" */
export const formatDay = (iso: string) => inZone(iso, "EEE d MMM");
/** "14:00" */
export const formatTime = (iso: string) => inZone(iso, "HH:mm");
/** "Tue 9 Dec, 14:00" */
export const formatDateTime = (iso: string) => inZone(iso, "EEE d MMM, HH:mm");
/** "Tue 9 Dec 2026, 14:00" – for records people may look at much later. */
export const formatDateTimeLong = (iso: string) => inZone(iso, "EEE d MMM yyyy, HH:mm");

/** "Tue 9 Dec, 14:00–16:00", or "Tue 9 Dec, 22:00 – Wed 10 Dec, 02:00" when the visit passes midnight. */
export function formatRange(startIso: string, endIso: string): string {
  const sameDay = inZone(startIso, "yyyy-MM-dd") === inZone(endIso, "yyyy-MM-dd");
  return sameDay
    ? `${formatDay(startIso)}, ${formatTime(startIso)}–${formatTime(endIso)}`
    : `${formatDay(startIso)}, ${formatTime(startIso)} – ${formatDay(endIso)}, ${formatTime(endIso)}`;
}

/** 45 → "45 min", 120 → "2 h", 90 → "1 h 30 min". */
export function formatDuration(minutes: number): string {
  const whole = Math.max(0, Math.round(minutes));
  const hours = Math.floor(whole / 60);
  const rest = whole % 60;
  if (hours === 0) return `${rest} min`;
  return rest === 0 ? `${hours} h` : `${hours} h ${rest} min`;
}

/**
 * A date-and-time typed into a `datetime-local` box ("2026-12-10T10:00") is a wall-clock time in India, whatever
 * time zone the browser is in. Returns the instant as an ISO string with the offset the API expects, or null if the
 * text isn't a real date and time.
 */
export function instantFromLocalInput(value: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) return null;
  const instant = fromZonedTime(value, APP_TIMEZONE);
  if (Number.isNaN(instant.getTime())) return null;
  // A real calendar check: "2026-02-31T10:00" must not quietly become 3 March.
  return formatInTimeZone(instant, APP_TIMEZONE, "yyyy-MM-dd'T'HH:mm") === value ? instant.toISOString() : null;
}

const YMD = /^\d{4}-\d{2}-\d{2}$/;

/** Today's date in India as "YYYY-MM-DD" (what a date box and the API's serviceDate use). */
export const todayInIndia = (now: Date = new Date()): string => formatInTimeZone(now, APP_TIMEZONE, "yyyy-MM-dd");

/** "YYYY-MM-DD" in India → [the first instant of that day, the last], as ISO strings – for "from" / "to" date filters. */
export function dayRangeIso(ymd: string): { start: string; end: string } | null {
  if (!YMD.test(ymd)) return null;
  const start = fromZonedTime(`${ymd}T00:00:00`, APP_TIMEZONE);
  if (Number.isNaN(start.getTime()) || formatInTimeZone(start, APP_TIMEZONE, "yyyy-MM-dd") !== ymd) return null;
  const end = fromZonedTime(`${ymd}T23:59:59.999`, APP_TIMEZONE);
  return { start: start.toISOString(), end: end.toISOString() };
}

/** An instant → its date and time in India, the way the booking boxes want them ("2026-12-10", "14:00"). */
export const dateInIndia = (iso: string): string => inZone(iso, "yyyy-MM-dd");
export const timeInIndia = (iso: string): string => inZone(iso, "HH:mm");
