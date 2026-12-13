import { UNREACHABLE_MESSAGE } from "../api-error";

/** The line shown above the sign-in form when someone arrives there for a reason (see `loginUrl`). */
export function loginNotice(reason: string | undefined): string | null {
  switch (reason) {
    case "expired":
      return "Your session has ended. Please sign in again.";
    case "unavailable":
      return UNREACHABLE_MESSAGE;
    default:
      return null;
  }
}
