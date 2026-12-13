import type { NextRequest } from "next/server";
import { callApi } from "@/lib/api-core";
import { isApiError } from "@/lib/api-error";
import { ACCESS_COOKIE } from "@/lib/auth/constants";
import { clientHeaders, errorResponse, failure, noStoreJson, rejectCrossSite } from "@/lib/auth/route-helpers";

/**
 * A 5-minute token for the browser's live-updates connection. The page can't read its own httpOnly cookies, so it asks
 * here and gets a token that is only good for the live connection (the API refuses it for anything else).
 */
export async function POST(request: NextRequest) {
  const blocked = rejectCrossSite(request);
  if (blocked) return blocked;

  const token = request.cookies.get(ACCESS_COOKIE)?.value;
  if (!token) return failure(401, "UNAUTHENTICATED", "Please sign in to continue.");

  try {
    const result = await callApi<{ token: string; expiresInSeconds: number }>("/auth/socket-token", {
      method: "POST",
      token,
      headers: clientHeaders(request),
    });
    return noStoreJson(result);
  } catch (error) {
    if (isApiError(error)) return errorResponse(error);
    throw error;
  }
}
