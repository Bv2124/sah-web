import type { NextRequest } from "next/server";
import { callApi } from "@/lib/api-core";
import { ACCESS_COOKIE, REFRESH_COOKIE } from "@/lib/auth/constants";
import { clearSessionCookies } from "@/lib/auth/cookies";
import { rotateSession } from "@/lib/auth/rotate";
import { clientHeaders, redirectTo, rejectCrossSite } from "@/lib/auth/route-helpers";
import { isTokenUsable } from "@/lib/auth/tokens";

/**
 * Signs out: ends the session at the API (so the refresh token stops working everywhere) and clears the cookies.
 * Used by a plain `<form method="post">`, so it works without any page script. Always ends on the sign-in page –
 * even if the API can't be reached, this browser is signed out.
 */
export async function POST(request: NextRequest) {
  const blocked = rejectCrossSite(request);
  if (blocked) return blocked;

  const refreshToken = request.cookies.get(REFRESH_COOKIE)?.value;
  if (refreshToken) {
    try {
      let access = request.cookies.get(ACCESS_COOKIE)?.value;
      let refresh = refreshToken;
      // Trade in the refresh token first if the access one has lapsed. If that fails, carry on: the API accepts the
      // refresh token on its own as proof for ending its session.
      if (!access || !isTokenUsable(access, Date.now(), 0)) {
        try {
          const renewed = await rotateSession(refreshToken, { headers: clientHeaders(request) });
          access = renewed.accessToken;
          refresh = renewed.refreshToken;
        } catch {
          access = undefined;
        }
      }
      const end = () =>
        callApi("/auth/logout", {
          method: "POST",
          token: access,
          body: { refreshToken: refresh },
          headers: clientHeaders(request),
        });
      await end().catch(end); // one more try after a passing failure
    } catch {
      // Best effort: the cookies are cleared below either way, and an unused session expires on its own (72 hours).
    }
  }

  const response = redirectTo("/login", 303);
  clearSessionCookies(response);
  return response;
}
