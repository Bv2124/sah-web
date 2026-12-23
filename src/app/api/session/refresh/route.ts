import type { NextRequest, NextResponse } from "next/server";
import { isApiError } from "@/lib/api-error";
import { clearSessionCookies, setSessionCookies } from "@/lib/auth/cookies";
import { REFRESH_COOKIE } from "@/lib/auth/constants";
import { rotateSession } from "@/lib/auth/rotate";
import { clientHeaders, errorResponse, failure, noStoreJson, redirectTo, rejectCrossSite } from "@/lib/auth/route-helpers";
import { safeNextPath } from "@/lib/auth/safe-redirect";
import { loginUrl, refreshUrl } from "@/lib/auth/urls";

/**
 * Whether this failure means "the session is over" (clear the cookies) rather than "try again later":
 * 401 unknown or used token, 403 turned-off account, 400 a token the API can't even read (a damaged cookie).
 */
const endsSession = (status: number) => status === 400 || status === 401 || status === 403;

/**
 * The API retires a refresh token the moment it is used. Two requests that carry the same token and reach different
 * server instances at the same moment (several instances on a serverless host; rotate.ts can only share the answer
 * within one process) race: one is renewed, the other is told 401 – and if that loser then cleared the cookies it
 * would wipe the winner's fresh ones and sign the person out for nothing. So a 401 is not final the first time:
 * the loser waits a moment and sends the browser back here once more. By then the winner's cookies have usually
 * arrived, so the browser carries the new refresh token and the second try succeeds; a token that is really dead
 * is refused again and only then are the cookies cleared. (Real fix: the API accepting the just-retired token for
 * a few seconds – docs/DEPLOY.md.)
 */
export const RACE_PAUSE_MS = 300;
const RETRY_PARAM = "retry";
const pause = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/**
 * GET: the proxy sends people here when their access token has run out. A good refresh token silently signs them
 * back in and returns them to the page they asked for; otherwise they land on the sign-in page.
 */
export async function GET(request: NextRequest): Promise<NextResponse> {
  // Another website must not be able to make the person's browser renew (and so retire) their tokens by embedding this
  // address (an image, a frame…). A real navigation – a link from an email or chat, which is "cross-site" but a page
  // visit – is still allowed: it can only land the person on their own page or the sign-in page.
  if (request.headers.get("sec-fetch-mode") !== "navigate") {
    const blocked = rejectCrossSite(request);
    if (blocked) return blocked;
  }
  const next = safeNextPath(request.nextUrl.searchParams.get("next"));
  const isRetry = request.nextUrl.searchParams.get(RETRY_PARAM) === "1";
  const refreshToken = request.cookies.get(REFRESH_COOKIE)?.value;

  if (!refreshToken) {
    const response = redirectTo(loginUrl({ next }));
    clearSessionCookies(response); // drops a stale access token too
    return response;
  }

  try {
    const result = await rotateSession(refreshToken, { headers: clientHeaders(request) });
    const response = redirectTo(next);
    setSessionCookies(response, result);
    return response;
  } catch (error) {
    if (isApiError(error) && error.status === 401 && !isRetry) {
      await pause(RACE_PAUSE_MS);
      return redirectTo(`${refreshUrl(next)}&${RETRY_PARAM}=1`);
    }
    if (isApiError(error) && endsSession(error.status)) {
      const response = redirectTo(loginUrl({ next, reason: "expired" }));
      clearSessionCookies(response);
      return response;
    }
    // The API is busy or unreachable: keep the cookies so a retry works, and say so on the sign-in page.
    return redirectTo(loginUrl({ next, reason: "unavailable" }));
  }
}

/** POST: the same, for browser code that wants to renew quietly (the live-updates connection). Answers `{ ok: true }`. */
export async function POST(request: NextRequest): Promise<NextResponse> {
  const blocked = rejectCrossSite(request);
  if (blocked) return blocked;

  const refreshToken = request.cookies.get(REFRESH_COOKIE)?.value;
  if (!refreshToken) return failure(401, "UNAUTHENTICATED", "Your session has ended. Please sign in again.");

  try {
    const result = await rotateSession(refreshToken, { headers: clientHeaders(request) });
    const response = noStoreJson({ ok: true });
    setSessionCookies(response, result);
    return response;
  } catch (error) {
    if (!isApiError(error)) throw error;
    const response = errorResponse(error);
    // A 401 may only mean another request renewed the session first (see RACE_PAUSE_MS): clearing the cookies here
    // could wipe the new ones. The next page visit goes through GET above, which settles it. 400 and 403 are final.
    if (endsSession(error.status) && error.status !== 401) clearSessionCookies(response);
    return response;
  }
}
