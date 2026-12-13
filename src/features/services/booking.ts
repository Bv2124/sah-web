import { dateInIndia, formatDuration, timeInIndia } from "@/lib/format";
import type { Meta, ServiceDetail } from "@/types/api";

// Small pure helpers shared by the booking form and the "Change times" dialog (unit-tested).

/** "Between 06:00 and 22:00, from 30 min to 4 h. Outside those hours, switch on Overnight visit." – from GET /api/meta. */
export function bookingWindowHint(window: Meta["bookingWindow"]): string {
  return (
    `Between ${window.start} and ${window.end}, from ${formatDuration(window.minDurationMinutes)} to ` +
    `${formatDuration(window.standardMaxDurationMinutes)}. Outside those hours, switch on “Overnight visit”.`
  );
}

/** What a price check depends on. A quote is shown only while the form still matches the one it was made for. */
export function quoteKey(values: { type?: unknown; serviceDate?: unknown; startTime?: unknown; endTime?: unknown; overnight?: unknown; extensionApproved?: unknown }): string {
  return JSON.stringify([values.type, values.serviceDate, values.startTime, values.endTime, Boolean(values.overnight), Boolean(values.extensionApproved)]);
}

/** A service's times as the boxes of the "Change times" dialog show them (India time). */
export function timesOf(service: Pick<ServiceDetail, "startAt" | "endAt" | "overnight" | "extensionApproved">) {
  return {
    serviceDate: dateInIndia(service.startAt),
    startTime: timeInIndia(service.startAt),
    endTime: timeInIndia(service.endAt),
    overnight: service.overnight,
    extensionApproved: service.extensionApproved,
  };
}

/** Once a service has started its start can't move (the API refuses it) – only the end can change. */
export const startIsFixed = (status: ServiceDetail["status"]): boolean => status === "IN_PROGRESS" || status === "ON_HOLD";

/** Coordinates typed into a box, or null if they aren't a usable pair. */
export function pointFrom(lat: unknown, lng: unknown): { lat: number; lng: number } | null {
  const toNumber = (value: unknown) => (typeof value === "number" ? value : typeof value === "string" && value.trim() !== "" ? Number(value) : NaN);
  const point = { lat: toNumber(lat), lng: toNumber(lng) };
  const valid = Number.isFinite(point.lat) && Number.isFinite(point.lng) && Math.abs(point.lat) <= 90 && Math.abs(point.lng) <= 180;
  return valid ? point : null;
}
