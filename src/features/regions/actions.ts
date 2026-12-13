"use server";

import { apiPatch, apiPost } from "@/lib/api";
import type { ActionResult } from "@/lib/action";
import { invalidInput, runAction } from "@/lib/actions";
import { refreshMeta } from "@/lib/meta";
import { requireAdmin } from "@/lib/session";
import type { RegionItem } from "@/types/api";
import { idSchema, isActiveSchema, regionNameSchema } from "./schemas";

// See features/people/actions.ts: every action checks who is asking and what was sent, then lets the API decide.
// Only administrators change regions. After a change the cached GET /api/meta is thrown away, so booking forms and
// filters list the new names (and drop a switched-off region) straight away.

/** Runs the change and, when it worked, refreshes the cached region list. */
async function changeRegions(work: () => Promise<RegionItem>): Promise<ActionResult<RegionItem>> {
  const result = await runAction(work);
  if (result.ok) refreshMeta();
  return result;
}

/** Adds a region (switched on). A taken name comes back on the `name` field. */
export async function createRegionAction(input: unknown): Promise<ActionResult<RegionItem>> {
  await requireAdmin();
  const parsed = regionNameSchema.safeParse(input);
  if (!parsed.success) return invalidInput(parsed.error);
  return changeRegions(() => apiPost<RegionItem>("/regions", parsed.data));
}

/** Gives a region a new name. A taken name comes back on the `name` field. */
export async function renameRegionAction(id: unknown, input: unknown): Promise<ActionResult<RegionItem>> {
  await requireAdmin();
  const regionId = idSchema.safeParse(id);
  const parsed = regionNameSchema.safeParse(input);
  if (!regionId.success) return invalidInput(regionId.error);
  if (!parsed.success) return invalidInput(parsed.error);
  return changeRegions(() => apiPatch<RegionItem>(`/regions/${encodeURIComponent(regionId.data)}`, parsed.data));
}

/**
 * Switches a region off or on. The switch is the only "field" in its confirm dialog, so when the API puts its reason on
 * `isActive` ("Keep at least one region switched on – clients need one to book.") that reason becomes the message the
 * dialog shows.
 */
export async function switchRegionAction(id: unknown, isActive: unknown): Promise<ActionResult<RegionItem>> {
  await requireAdmin();
  const regionId = idSchema.safeParse(id);
  const switchTo = isActiveSchema.safeParse(isActive);
  if (!regionId.success) return invalidInput(regionId.error);
  if (!switchTo.success) return invalidInput(switchTo.error);
  const result = await changeRegions(() => apiPatch<RegionItem>(`/regions/${encodeURIComponent(regionId.data)}`, { isActive: switchTo.data }));
  const reason = result.ok ? undefined : result.error.fields?.["isActive"];
  return !result.ok && reason ? { ok: false, error: { ...result.error, message: reason } } : result;
}
