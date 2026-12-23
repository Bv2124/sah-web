import type { AvailablePerson, ServiceStatus } from "@/types/api";

// Who can be picked for a service. The API has the final say (ASSIGNEE_NOT_ELIGIBLE, TECHNICIAN_BUSY) – these only
// keep the list to people it could accept, and explain the rest.

export type PickPurpose = "primary" | "co-tech";

/**
 * Who GET /api/technicians/available should list. A sample service is led by a trainee, and co-technicians can be
 * technicians or trainees ("TRAINEE" lists both); a regular service is led by a technician.
 */
export const availableRoleFor = (purpose: PickPurpose, isSample: boolean): "TECHNICIAN" | "TRAINEE" =>
  purpose === "primary" && !isSample ? "TECHNICIAN" : "TRAINEE";

/** A visit that has begun (running or on hold): changing who leads it is a handover (docs/SPEC.md §5), not a re-assignment. */
export const isHandoverStatus = (status: ServiceStatus): boolean => status === "IN_PROGRESS" || status === "ON_HOLD";

/**
 * The time the new person must be free for. A handover needs them from now until the service ends (the API checks the
 * same), so the list is asked for that – not for the whole original time, which would turn away people who are only
 * busy earlier today. Once the end time has passed, or if the start is still ahead, the service's own time is used.
 */
export function handoverSlot<T extends { startAt: string; endAt: string }>(slot: T, now: Date): T {
  const from = now.getTime();
  return from > Date.parse(slot.startAt) && from < Date.parse(slot.endAt) ? { ...slot, startAt: now.toISOString() } : slot;
}

export interface PickerRow extends AvailablePerson {
  /** Why this person can't be chosen, in words – null when they can. */
  blockedBecause: string | null;
}

/**
 * The people to show, free ones first (the API's order – same region, then A to Z – is kept inside each group).
 * A sample service is led by a trainee (docs/SPEC.md §7), so technicians are left out as its primary. People already
 * on the service are shown but can't be chosen again.
 */
export function pickerRows(
  people: readonly AvailablePerson[],
  { purpose, isSample, onService }: { purpose: PickPurpose; isSample: boolean; onService: ReadonlySet<string> },
): PickerRow[] {
  const rows = people
    .filter((person) => !(purpose === "primary" && isSample && person.role !== "TRAINEE"))
    .map((person) => ({
      ...person,
      blockedBecause: onService.has(person.id)
        ? "Already on this service."
        : person.available
          ? null
          : (person.reason ?? "Busy at this time."),
    }));
  return [...rows.filter((row) => row.blockedBecause === null), ...rows.filter((row) => row.blockedBecause !== null)];
}
