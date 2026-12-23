"use server";

import { apiDelete, apiPost, apiPut } from "@/lib/api";
import { type ActionResult } from "@/lib/action";
import { invalidInput, runAction } from "@/lib/actions";
import { requireAdmin } from "@/lib/session";
import type { HolidayAdded, PricingSettings, SchedulingSettings } from "@/types/api";
import { holidaySchema, idSchema, pricingSchema, schedulingSchema } from "./schemas";

// See features/people/actions.ts: every action checks who is asking and what was sent, then lets the API decide.
// Only administrators change settings and holidays.

/** Saves the rest rules (gap between services, rest after an overnight service). */
export async function saveSchedulingAction(input: unknown): Promise<ActionResult<SchedulingSettings>> {
  await requireAdmin();
  const parsed = schedulingSchema.safeParse(input);
  if (!parsed.success) return invalidInput(parsed.error);
  return runAction(() => apiPut<SchedulingSettings>("/settings/scheduling", parsed.data));
}

/** Saves the prices (rate per hour for each kind of service, overnight multiplier, technician's share). Administrators only. */
export async function savePricingAction(input: unknown): Promise<ActionResult<PricingSettings>> {
  await requireAdmin();
  const parsed = pricingSchema.safeParse(input);
  if (!parsed.success) return invalidInput(parsed.error);
  return runAction(() => apiPut<PricingSettings>("/settings/pricing", parsed.data));
}

export async function addHolidayAction(input: unknown): Promise<ActionResult<HolidayAdded>> {
  await requireAdmin();
  const parsed = holidaySchema.safeParse(input);
  if (!parsed.success) return invalidInput(parsed.error);
  return runAction(() => apiPost<HolidayAdded>("/holidays", parsed.data));
}

export async function removeHolidayAction(id: unknown): Promise<ActionResult<void>> {
  await requireAdmin();
  const holidayId = idSchema.safeParse(id);
  if (!holidayId.success) return invalidInput(holidayId.error);
  return runAction(() => apiDelete<void>(`/holidays/${encodeURIComponent(holidayId.data)}`));
}
