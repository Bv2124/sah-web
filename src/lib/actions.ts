import "server-only";
import type { ZodError } from "zod";
import { failed, succeeded, type ActionResult } from "./action";
import { isApiError } from "./api-error";

/**
 * Runs the API calls of a server action and turns a refusal into a result the form can show. Anything that isn't a
 * refusal from the API – including Next's own redirect (sent when the person has to sign in again) – is rethrown.
 */
export async function runAction<T>(work: () => Promise<T>): Promise<ActionResult<T>> {
  try {
    return succeeded(await work());
  } catch (error) {
    if (!isApiError(error)) throw error;
    return {
      ok: false,
      error: {
        code: error.code,
        message: error.message,
        ...(error.fields ? { fields: error.fields } : {}),
        ...(error.reasons ? { reasons: error.reasons } : {}),
      },
    };
  }
}

/** A message per field from a failed input check (the first problem of each field). A server action is a public door: never trust its input. */
export function invalidInput(error: ZodError): ActionResult<never> {
  const fields: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.join(".") || "form";
    fields[key] ??= issue.message;
  }
  return failed("VALIDATION_ERROR", "Please check the highlighted details.", fields);
}
