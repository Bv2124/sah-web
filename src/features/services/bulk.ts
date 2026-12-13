// Changing several services at once – the pure part (no React), unit-tested. The API decides which services can take a
// change (POST /api/services/bulk/check) and makes it (POST /api/services/bulk); this file only builds what is sent and
// turns the answer into words. It never decides on its own whether a status change is allowed.

import type { BulkChange, BulkResult, BulkResultItem } from "@/types/api";

/** What staff can do to selected services. "Change status" offers the status ones; the others have their own buttons. */
export type BulkKind = "change-times" | "assign" | "unassign" | "hold" | "release-hold" | "cancel";

export interface BulkKindText {
  /** Menu entry / button. */
  label: string;
  /** Dialog title, e.g. "Put 3 services on hold". */
  title: (count: number) => string;
  /** What happens, in one or two sentences. */
  description: string;
  /** The final button, e.g. "Put 3 on hold". */
  confirm: (count: number) => string;
  /** Heart-red final button (can't be undone). */
  destructive: boolean;
}

const services = (n: number) => `${n} service${n === 1 ? "" : "s"}`;

export const BULK_KINDS: Record<BulkKind, BulkKindText> = {
  "change-times": {
    label: "Change times",
    title: (n) => `Change the times of ${services(n)}`,
    description: "Move them to another date, shift them by an amount, or give them all the same date and times. The booking rules and who is free are checked for each service.",
    confirm: (n) => `Change ${services(n)}`,
    destructive: false,
  },
  assign: {
    label: "Assigned – choose a technician",
    title: (n) => `Assign a technician to ${services(n)}`,
    description: "A service becomes Assigned only when someone leads it. The technician must be free at each service's time.",
    confirm: (n) => `Assign ${services(n)}`,
    destructive: false,
  },
  unassign: {
    label: "Unassigned – take the technician off",
    title: (n) => `Take the technician off ${services(n)}`,
    description: "Only assigned services can go back to Unassigned. Co-technicians stay on the service.",
    confirm: (n) => `Unassign ${services(n)}`,
    destructive: false,
  },
  hold: {
    label: "On hold",
    title: (n) => `Put ${services(n)} on hold`,
    description: "Only assigned or in-progress services can be put on hold. The client and the team are told, and only staff can take the hold off.",
    confirm: (n) => `Put ${services(n)} on hold`,
    destructive: false,
  },
  "release-hold": {
    label: "Take off hold",
    title: (n) => `Take ${services(n)} off hold`,
    description: "Each service goes back to the status it had before the hold (Assigned or In progress).",
    confirm: (n) => `Take ${services(n)} off hold`,
    destructive: false,
  },
  cancel: {
    label: "Cancelled",
    title: (n) => `Cancel ${services(n)}`,
    description: "The clients and everyone on the services are told. Paid services are marked “Refund pending”. This can’t be undone.",
    confirm: (n) => `Cancel ${services(n)}`,
    destructive: true,
  },
};

/** The status choices in "Change status", in the order of the status flow. */
export const STATUS_KINDS: readonly BulkKind[] = ["assign", "unassign", "hold", "release-hold", "cancel"];

export type TimesMode = "date" | "shift" | "set";

/** What the dialog's form holds (strings from inputs; numbers parsed here). */
export interface BulkFormValues {
  timesMode?: TimesMode;
  serviceDate?: string;
  startTime?: string;
  endTime?: string;
  overnight?: boolean;
  shiftDays?: string;
  shiftHours?: string;
  shiftMinutes?: string;
  shiftDirection?: "later" | "earlier";
  userId?: string;
  cancelReason?: string;
  cancelNote?: string;
}

const whole = (value: string | undefined) => {
  const n = Number((value ?? "").trim() || "0");
  return Number.isFinite(n) ? Math.trunc(n) : Number.NaN;
};

/** "1 day 2 hours later" → +1560. NaN when a box isn't a whole number. */
export function shiftInMinutes(values: Pick<BulkFormValues, "shiftDays" | "shiftHours" | "shiftMinutes" | "shiftDirection">): number {
  const total = whole(values.shiftDays) * 24 * 60 + whole(values.shiftHours) * 60 + whole(values.shiftMinutes);
  return values.shiftDirection === "earlier" ? -total : total;
}

/**
 * The body for POST /api/services/bulk(/check). Field problems the person can fix come back as `fields` (keyed like the
 * form), so nothing obviously incomplete is sent; everything else – status, booking rules, who is busy – is the API's job.
 */
export function toBulkChange(
  kind: BulkKind,
  serviceIds: readonly string[],
  values: BulkFormValues,
): { ok: true; body: BulkChange } | { ok: false; fields: Record<string, string> } {
  const ids = [...serviceIds];
  const fields: Record<string, string> = {};
  if (ids.length === 0) return { ok: false, fields: { serviceIds: "Choose at least one service." } };

  switch (kind) {
    case "change-times": {
      const mode = values.timesMode ?? "date";
      if (mode === "shift") {
        const minutes = shiftInMinutes(values);
        if (!Number.isFinite(minutes)) fields["shift"] = "Use whole numbers for days, hours and minutes.";
        else if (minutes === 0) fields["shift"] = "Enter how much to move the services by.";
        else if (Math.abs(minutes) > 7 * 24 * 60) fields["shift"] = "Move by at most 7 days.";
        return Object.keys(fields).length ? { ok: false, fields } : { ok: true, body: { action: kind, serviceIds: ids, times: { mode, minutes } } };
      }
      if (!values.serviceDate) fields["serviceDate"] = "Choose a date.";
      if (mode === "date") {
        return Object.keys(fields).length
          ? { ok: false, fields }
          : { ok: true, body: { action: kind, serviceIds: ids, times: { mode, serviceDate: values.serviceDate! } } };
      }
      if (!values.startTime) fields["startTime"] = "Enter a start time like 09:30.";
      if (!values.endTime) fields["endTime"] = "Enter an end time like 11:30.";
      return Object.keys(fields).length
        ? { ok: false, fields }
        : {
            ok: true,
            body: {
              action: kind,
              serviceIds: ids,
              times: { mode, serviceDate: values.serviceDate!, startTime: values.startTime!, endTime: values.endTime!, overnight: Boolean(values.overnight) },
            },
          };
    }
    case "assign":
      if (!values.userId) return { ok: false, fields: { userId: "Choose a technician." } };
      return { ok: true, body: { action: kind, serviceIds: ids, userId: values.userId } };
    case "cancel": {
      if (!values.cancelReason) return { ok: false, fields: { cancelReason: "Choose a reason." } };
      const note = values.cancelNote?.trim();
      return { ok: true, body: { action: kind, serviceIds: ids, cancelReason: values.cancelReason, ...(note ? { cancelNote: note } : {}) } };
    }
    case "unassign":
    case "hold":
    case "release-hold":
      return { ok: true, body: { action: kind, serviceIds: ids } };
  }
}

/** The services that can't take the change, for the "these won't change" list. */
export const blockedItems = (result: BulkResult): BulkResultItem[] => result.items.filter((item) => !item.ok);

/** "SAH-000123 – This service is unassigned, so you can't put it on hold now." */
export const blockedLine = (item: BulkResultItem) => `${item.code ?? "A service"} – ${item.error?.message ?? "It can't take this change."}`;

/** The toast after applying: what changed, and how many didn't. */
export function appliedSummary(result: BulkResult): string {
  if (result.okCount === 0) return "Nothing was changed.";
  const changed = `${services(result.okCount)} changed.`;
  return result.failedCount === 0 ? changed : `${changed} ${services(result.failedCount)} couldn’t be changed – see the list.`;
}
