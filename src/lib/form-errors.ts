import type { ActionError } from "./action";

/**
 * Splits an action's error into messages for the form's own fields and what is left over for the top of the form
 * (a message about a field the form doesn't have, or no field at all). Pure, so the form code stays small.
 */
export function splitFieldErrors(
  error: ActionError,
  formFields: readonly string[],
): { fields: Record<string, string>; formMessage: string | null } {
  const fields: Record<string, string> = {};
  const stray: string[] = [];
  for (const [name, message] of Object.entries(error.fields ?? {})) {
    if (formFields.includes(name)) fields[name] = message;
    else stray.push(message);
  }
  const hasFieldMessages = Object.keys(fields).length > 0;
  // "Please check the highlighted details." only makes sense when something is highlighted.
  if (error.code === "VALIDATION_ERROR" && hasFieldMessages && stray.length === 0) return { fields, formMessage: null };
  return { fields, formMessage: stray[0] ?? error.message };
}

/** The one message to show where there are no fields to highlight (a confirm dialog): the API's field message if it sent one. */
export function dialogMessage(error: ActionError): string {
  return splitFieldErrors(error, []).formMessage ?? error.message;
}
