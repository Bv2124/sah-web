"use server";

import { apiPatch, apiPost } from "@/lib/api";
import type { ActionResult } from "@/lib/action";
import { invalidInput, runAction } from "@/lib/actions";
import { requireStaff } from "@/lib/session";
import type { CreatedUser, UserItem } from "@/types/api";
import { idSchema, onboardSchema, updateInputSchema } from "./schemas";

// Server actions are public doors: each one checks who is asking and checks its input before calling the API, and the
// API still decides what that person may do. Add a new action here, return an ActionResult, call it with useAction().
// (A "use server" file may only export async functions – shared values live in schemas.ts.)

/** Onboards a trainee (or, for an administrator, a coordinator). The temporary password comes back once. */
export async function createPersonAction(input: unknown): Promise<ActionResult<CreatedUser>> {
  await requireStaff();
  const parsed = onboardSchema.safeParse(input);
  if (!parsed.success) return invalidInput(parsed.error);
  const { regionId, ...rest } = parsed.data;
  return runAction(() => apiPost<CreatedUser>("/users", { ...rest, regionId: regionId === "" ? null : regionId }));
}

/** Changes details, switches an account on or off, or changes a role. Send only what changes. */
export async function updatePersonAction(id: unknown, input: unknown): Promise<ActionResult<UserItem>> {
  await requireStaff();
  const personId = idSchema.safeParse(id);
  const changes = updateInputSchema.safeParse(input);
  if (!personId.success) return invalidInput(personId.error);
  if (!changes.success) return invalidInput(changes.error);
  const { regionId, ...rest } = changes.data;
  const body = { ...rest, ...(regionId !== undefined ? { regionId: regionId === "" ? null : regionId } : {}) };
  return runAction(() => apiPatch<UserItem>(`/users/${encodeURIComponent(personId.data)}`, body));
}

/** Trainee → technician. The API checks the promotion rule again, whatever the screen showed. */
export async function promotePersonAction(id: unknown): Promise<ActionResult<UserItem>> {
  await requireStaff();
  const personId = idSchema.safeParse(id);
  if (!personId.success) return invalidInput(personId.error);
  return runAction(() => apiPost<UserItem>(`/users/${encodeURIComponent(personId.data)}/promote`));
}
