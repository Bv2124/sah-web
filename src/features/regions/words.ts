import type { Tone } from "@/components/common/status-tones";

// How a region reads in the Settings list. Pure, so it is tested and the same everywhere.

/** Status in words (never colour alone), with the badge tone the Training page uses for the same idea. */
export const regionStatus = (isActive: boolean): { label: string; tone: Tone } =>
  isActive ? { label: "Switched on", tone: "active" } : { label: "Switched off", tone: "paused" };

/** "No one", "1 person", "12 people". */
export const peopleInWords = (count: number) => (count === 0 ? "No one" : `${count} ${count === 1 ? "person" : "people"}`);

/** "None", "1 service", "3 services" (under the heading "Open services"). */
export const openServicesInWords = (count: number) => (count === 0 ? "None" : `${count} ${count === 1 ? "service" : "services"}`);

/** What switching off means, said in the confirm dialog. */
export const SWITCH_OFF_MEANS = "Clients can't choose it for new bookings. Its people and services stay as they are.";

/** What switching back on means. */
export const SWITCH_ON_MEANS = "Clients can choose it again when they book, and new people can be put in it.";
