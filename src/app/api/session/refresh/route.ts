import type { NextRequest, NextResponse } from "next/server";
import { isApiError } from "@/lib/api-error";
import { clearSessionCookies, setSessionCookies } from "@/lib/auth/cookies";
import { REFRESH_COOKIE } from "@/lib/auth/constants";
import { rotateSession } from "@/lib/auth/rotate";
import { clientHeaders, errorResponse, failure, noStoreJson, redirectTo, rejectCrossSite } from "@/lib/auth/route-helpers";
import { safeNextPath } from "@/lib/auth/safe-redirect";
import { loginUrl } from "@/lib/auth/urls";

/**
 * Whether this failure means "the session is over" (clear the cookies) rather than "try again later":
 * 401 unknown or used token, 403 turned-off account, 400 a token the API can't even read (a damaged cookie).
 */
const endsSession = (status: number) => status === 400 || status === 401 || status === 403;

/**
 * GET: the proxy sends people here when their access token has run out. A good refresh token silently signs them
 * back in and returns them to the page they asked for; otherwise they land on the sign-in page.
 */
export async function GET(request: NextRequest): Promise<NextResponse> {
  const next = safeNextPath(request.nextUrl.searchParams.get("next"));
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
    if (endsSession(error.status)) clearSessionCookies(response);
    return response;
  }
}
