// What a server action answers (web/CLAUDE.md "Changing things"). Actions never throw for things people can fix –
// they answer { ok: false, error } with the API's own plain-text message and, when there is one, a message per form field.
// Shared by server actions and the forms that call them, so it holds no server-only code.

export interface ActionError {
  code: string;
  message: string;
  /** A message for each form field the API (or the input check) found a problem with. */
  fields?: Record<string, string>;
  /** Plain-text reasons, e.g. why a trainee can't be promoted yet. */
  reasons?: string[];
}

export type ActionResult<T = null> = { ok: true; data: T } | { ok: false; error: ActionError };

export const succeeded = <T>(data: T): ActionResult<T> => ({ ok: true, data });

export const failed = (code: string, message: string, fields?: Record<string, string>): ActionResult<never> => ({
  ok: false,
  error: { code, message, ...(fields ? { fields } : {}) },
});

/** Shown when the call itself failed (connection dropped, session renewed in the background) – nothing is known to have been saved. */
export const TRY_AGAIN = "That didn't go through. Please try again.";
