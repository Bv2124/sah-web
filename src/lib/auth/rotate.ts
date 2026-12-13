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
 * This is per server process. Running several web servers behind a load balancer is fine as long as one browser
 * sticks to one server (the usual default); see docs/DEPLOY.md.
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
