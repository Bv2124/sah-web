"use server";

import { apiDelete, apiPost, apiPut } from "@/lib/api";
import { failed, type ActionResult } from "@/lib/action";
import { invalidInput, runAction } from "@/lib/actions";
import { instantFromLocalInput } from "@/lib/format";
import { requireStaff } from "@/lib/session";
import type { Availability } from "@/types/api";
import { idSchema, timeOffSchema, weeklySchema } from "./schemas";

// Staff change a technician's or trainee's availability on their behalf (the person does it themselves in the app).
// Every action checks who is asking and what was sent, then lets the API decide.

const base = (personId: string) => `/availability/people/${encodeURIComponent(personId)}`;

/** Saves the usual week (all seven days), or clears it with an empty list. */
export async function saveWeeklyAction(personId: unknown, input: unknown): Promise<ActionResult<Availability>> {
  await requireStaff();
  const id = idSchema.safeParse(personId);
  const parsed = weeklySchema.safeParse(input);
  if (!id.success) return invalidInput(id.error);
  if (!parsed.success) return invalidInput(parsed.error);
  return runAction(() => apiPut<Availability>(`${base(id.data)}/weekly`, parsed.data));
}

/** Adds time off. The times are typed as India time and sent with their offset. */
export async function addTimeOffAction(personId: unknown, input: unknown): Promise<ActionResult<Availability>> {
  await requireStaff();
  const id = idSchema.safeParse(personId);
  const parsed = timeOffSchema.safeParse(input);
  if (!id.success) return invalidInput(id.error);
  if (!parsed.success) return invalidInput(parsed.error);
  const startAt = instantFromLocalInput(parsed.data.startAt);
  const endAt = instantFromLocalInput(parsed.data.endAt);
  if (!startAt || !endAt) {
    return failed("VALIDATION_ERROR", "Please check the highlighted details.", {
      ...(startAt ? {} : { startAt: "Choose a date and time." }),
      ...(endAt ? {} : { endAt: "Choose a date and time." }),
    });
  }
  return runAction(() =>
    apiPost<Availability>(`${base(id.data)}/time-off`, { startAt, endAt, ...(parsed.data.note ? { note: parsed.data.note } : {}) }),
  );
}

export async function removeTimeOffAction(personId: unknown, timeOffId: unknown): Promise<ActionResult<Availability>> {
  await requireStaff();
  const person = idSchema.safeParse(personId);
  const timeOff = idSchema.safeParse(timeOffId);
  if (!person.success) return invalidInput(person.error);
  if (!timeOff.success) return invalidInput(timeOff.error);
  return runAction(() => apiDelete<Availability>(`${base(person.data)}/time-off/${encodeURIComponent(timeOff.data)}`));
}
