import type { NextRequest } from "next/server";
import { z } from "zod";
import { callApi } from "@/lib/api-core";
import { isApiError } from "@/lib/api-error";
import { ACCESS_COOKIE, REFRESH_COOKIE } from "@/lib/auth/constants";
import { setSessionCookies } from "@/lib/auth/cookies";
import { rotateSession } from "@/lib/auth/rotate";
import { clientHeaders, errorResponse, failure, noStoreJson, rejectCrossSite } from "@/lib/auth/route-helpers";
import { isTokenUsable } from "@/lib/auth/tokens";

const body = z.object({
  currentPassword: z.string().min(1, "Enter your current password.").max(200, "That password is too long."),
  newPassword: z.string().min(1, "Choose a new password.").max(200, "That password is too long."),
});

const signedOut = () => failure(401, "UNAUTHENTICATED", "Please sign in again.");

/**
 * Changes the signed-in person's password. Lives under /api/session because it needs the refresh cookie (sent nowhere
 * else): the API keeps this session and ends the others. A lapsed access token is renewed here first.
 */
export async function POST(request: NextRequest) {
  const blocked = rejectCrossSite(request);
  if (blocked) return blocked;

  const parsed = body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    const fields: Record<string, string> = {};
    for (const issue of parsed.error.issues) fields[String(issue.path[0] ?? "form")] ??= issue.message;
    return failure(400, "VALIDATION_ERROR", "Please check the highlighted details.", fields);
  }

  let refreshToken = request.cookies.get(REFRESH_COOKIE)?.value;
  if (!refreshToken) return signedOut();
  let accessToken = request.cookies.get(ACCESS_COOKIE)?.value;
  let renewed: Awaited<ReturnType<typeof rotateSession>> | null = null;
  try {
    if (!accessToken || !isTokenUsable(accessToken, Date.now(), 0)) {
      renewed = await rotateSession(refreshToken, { headers: clientHeaders(request) });
      accessToken = renewed.accessToken;
      refreshToken = renewed.refreshToken;
    }
    await callApi("/auth/change-password", {
      method: "POST",
      token: accessToken,
      body: { ...parsed.data, refreshToken },
      headers: clientHeaders(request),
    });
  } catch (error) {
    if (!isApiError(error)) throw error;
    const response = errorResponse(error);
    if (renewed) setSessionCookies(response, renewed); // the old refresh token is spent: keep the new one
    return response;
  }
  const response = noStoreJson({ ok: true });
  if (renewed) setSessionCookies(response, renewed);
  return response;
}
