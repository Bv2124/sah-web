// A server action that finds the access token expired (browser code only – no Next.js, no server-only imports).
//
// The proxy never lets such an action run: it answers 401 and leaves a note (ACTION_BLOCKED_COOKIE). Next's client
// turns that into a thrown error, so the caller can't see why – the note says it was safe to try again. This renews the
// session (POST /api/session/refresh, which carries the refresh cookie the proxy can't see) and runs the action once more.
// An action that failed for any other reason (the connection dropped halfway) is NEVER repeated: it may have been saved.
import { failed, TRY_AGAIN, type ActionResult } from "./action";
import { ACTION_BLOCKED_COOKIE } from "./auth/constants";

export const SESSION_ENDED_MESSAGE = "Your session has ended. Please sign in again to continue.";

/** What the retry needs from the browser; the tests give stand-ins. */
export interface RetryEnv {
  /** True once if the proxy left its note; takes the note away. */
  takeBlockedNote: () => boolean;
  /** Renews the session; how it ended. */
  renew: () => Promise<"renewed" | "ended" | "unavailable">;
}

export function browserRetryEnv(): RetryEnv {
  return {
    takeBlockedNote: () => {
      const present = document.cookie.split(";").some((part) => part.trim().startsWith(`${ACTION_BLOCKED_COOKIE}=`));
      if (present) document.cookie = `${ACTION_BLOCKED_COOKIE}=; Path=/; Max-Age=0; SameSite=Lax`;
      return present;
    },
    renew: async () => {
      try {
        const response = await fetch("/api/session/refresh", { method: "POST", credentials: "same-origin" });
        if (response.ok) return "renewed";
        return response.status === 400 || response.status === 401 || response.status === 403 ? "ended" : "unavailable";
      } catch {
        return "unavailable";
      }
    },
  };
}

/** Runs the action; if the proxy turned it away because the access token had expired, renews the session and runs it once more. */
export async function runWithRenewal<T>(call: () => Promise<ActionResult<T>>, env: RetryEnv = browserRetryEnv()): Promise<ActionResult<T>> {
  try {
    return await call();
  } catch {
    if (!env.takeBlockedNote()) return failed("REQUEST_FAILED", TRY_AGAIN);
  }
  const renewed = await env.renew();
  if (renewed === "ended") return failed("SESSION_ENDED", SESSION_ENDED_MESSAGE);
  if (renewed === "unavailable") return failed("REQUEST_FAILED", TRY_AGAIN);
  try {
    return await call();
  } catch {
    return failed("REQUEST_FAILED", TRY_AGAIN);
  }
}
