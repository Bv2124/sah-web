import { z } from "zod";
import type { Role } from "@/types/api";
import { profileSchema } from "./schemas";

/** The edit form's fields. The role is only shown to an administrator, so it is optional in the check. */
export const profileFormSchema = profileSchema.extend({ role: z.string().max(20) });
export type ProfileFormValues = z.infer<typeof profileFormSchema>;

export interface ProfileChanges {
  name?: string;
  phone?: string;
  regionId?: string | null;
  role?: Role;
}

/**
 * Only what the person actually changed, ready to send. Null when nothing changed. An emptied region is sent as null
 * ("no region"). The role is only included when the viewer may change it – the API would refuse it otherwise.
 */
export function profileDiff(before: ProfileFormValues, after: ProfileFormValues, mayChangeRole: boolean): ProfileChanges | null {
  const changes: ProfileChanges = {};
  const name = after.name.trim();
  const phone = after.phone.trim();
  if (name !== before.name) changes.name = name;
  if (phone !== before.phone) changes.phone = phone;
  if (after.regionId !== before.regionId) changes.regionId = after.regionId === "" ? null : after.regionId;
  if (mayChangeRole && after.role !== before.role) changes.role = after.role as Role;
  return Object.keys(changes).length > 0 ? changes : null;
}
