// Protection against booking the same service twice (a double click, a second tab, a retry after a dropped connection).
//
// The booking form makes one key per form and keeps it across retries until the booking succeeds; the API is meant to
// answer a repeated key with the booking it already made instead of making another.
//
// POST /api/services accepts `clientActionId` (docs/API.md): a repeat with the same id answers 201 with the booking it
// already made. The form also stays locked once a booking has succeeded, so the page opens the new service only once.
import { z } from "zod";

/** `true`: the API accepts `clientActionId` on POST /api/services. */
export const SEND_CLIENT_ACTION_ID = true;

/** A fresh key for one booking form. */
export const newClientActionId = (): string => crypto.randomUUID();

/** What the server action accepts as the key. Anything else is ignored rather than refused. */
export const clientActionIdSchema = z.uuid();

/** The booking as it goes to the API: with its `clientActionId` (when there is a valid one). */
export function bookingBody<T extends object>(body: T, clientActionId: unknown, enabled: boolean = SEND_CLIENT_ACTION_ID): T | (T & { clientActionId: string }) {
  if (!enabled) return body;
  const key = clientActionIdSchema.safeParse(clientActionId);
  return key.success ? { ...body, clientActionId: key.data } : body;
}
