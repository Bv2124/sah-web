import "server-only";
import { createHash } from "node:crypto";
import type { AuthResult } from "@/types/api";
import { callApi } from "../api-core";

/**
 * Trading in a refresh token. The API retires the old token the moment it is used, so two requests arriving together
 * with the same cookie (a page and its prefetches, two tabs…) would make the second one fail and sign the person out.
 * Requests that carry the same token therefore share one call to the API, and its result stays available for a short
 * while for the stragglers.
 *
 * This is per server process, and nothing makes one browser stick to one process: on a host that runs several
 * instances (Vercel, or a load balancer without sticky routing) two requests can still race at the API, and the loser
 * is told 401. refresh/route.ts softens that (it doesn't clear the cookies on the first 401 and retries once), but the
 * real fix is on the API's side – accept the just-retired token for ~15 s. See docs/DEPLOY.md ("Sign-in renewal").
 */
const RECENT_MS = 15_000;
const inFlight = new Map<string, Promise<AuthResult>>();

const keyFor = (refreshToken: string) => createHash("sha256").update(refreshToken).digest("hex");

export interface ClientHints {
  /** Passed on so the API's rate limits and session list see the person's browser, not this server. */
  headers?: Record<string, string>;
}

export function rotateSession(refreshToken: string, hints: ClientHints = {}): Promise<AuthResult> {
  const key = keyFor(refreshToken);
  const existing = inFlight.get(key);
  if (existing) return existing;

  const call = callApi<AuthResult>("/auth/refresh", {
    method: "POST",
    body: { refreshToken },
    headers: hints.headers ?? {},
  });
  inFlight.set(key, call);
  call.then(
    () => {
      // Keep the answer for stragglers, then forget it.
      setTimeout(() => inFlight.delete(key), RECENT_MS).unref?.();
    },
    () => inFlight.delete(key), // a failure is not shared: the next request may try again
  );
  return call;
}

/** For tests. */
export const forgetRotations = (): void => inFlight.clear();
