"use server";

import { apiPost } from "@/lib/api";
import type { ActionResult } from "@/lib/action";
import { invalidInput, runAction } from "@/lib/actions";
import { requireStaff } from "@/lib/session";
import type { DecideRequestResult } from "@/types/api";
import { approveSchema, declineSchema, idSchema, withoutEmptyNote } from "./schemas";

// See features/services/actions.ts. Staff answer cancel and co-technician requests; pause requests belong to the client
// (the API refuses staff), so the queue shows those without buttons.

const path = (requestId: string, verb: "approve" | "decline") => `/requests/${encodeURIComponent(requestId)}/${verb}`;

/** Approves a request. A co-technician request needs `userId` – the person to add. */
export async function approveRequestAction(requestId: unknown, input: unknown): Promise<ActionResult<DecideRequestResult>> {
  await requireStaff();
  const id = idSchema.safeParse(requestId);
  const values = approveSchema.safeParse(input ?? {});
  if (!id.success) return invalidInput(id.error);
  if (!values.success) return invalidInput(values.error);
  return runAction(() => apiPost<DecideRequestResult>(path(id.data, "approve"), withoutEmptyNote(values.data)));
}

export async function declineRequestAction(requestId: unknown, input: unknown): Promise<ActionResult<DecideRequestResult>> {
  await requireStaff();
  const id = idSchema.safeParse(requestId);
  const values = declineSchema.safeParse(input ?? {});
  if (!id.success) return invalidInput(id.error);
  if (!values.success) return invalidInput(values.error);
  return runAction(() => apiPost<DecideRequestResult>(path(id.data, "decline"), withoutEmptyNote(values.data)));
}
