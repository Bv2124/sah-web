import "server-only";
import { NextResponse, type NextRequest } from "next/server";
import { ApiError } from "../api-error";
import { portalHeaders } from "../portal-headers";

const NO_STORE = { "Cache-Control": "no-store" } as const;

/** JSON that must never be cached by the browser or a proxy (tokens, sessions). */
export function noStoreJson(body: unknown, init: { status?: number } = {}): NextResponse {
  return NextResponse.json(body, { status: init.status ?? 200, headers: NO_STORE });
}

export function errorResponse(error: ApiError): NextResponse {
  return noStoreJson(error.toBody(), { status: error.status });
}

export function failure(status: number, code: string, message: string, fields?: Record<string, string>): NextResponse {
  return errorResponse(new ApiError(status, code, message, fields ? { fields } : {}));
}

/**
 * A redirect with a relative Location. (An absolute one would be built from the request's host, which is the
 * internal address when the portal sits behind a reverse proxy.)
 */
export function redirectTo(path: string, status: 303 | 307 = 307): NextResponse {
  return new NextResponse(null, { status, headers: { Location: path, ...NO_STORE } });
}

/**
 * Refuses requests that another website made on the person's behalf. Browsers label every request with where it
 * came from (`Sec-Fetch-Site`); older ones send `Origin`. Cookies are sameSite=lax already – this is the second lock.
 */
export function rejectCrossSite(request: NextRequest): NextResponse | null {
  const site = request.headers.get("sec-fetch-site");
  if (site && site !== "same-origin" && site !== "none") {
    return failure(403, "FORBIDDEN", "This request didn't come from the S@H portal.");
  }
  const origin = request.headers.get("origin");
  if (origin) {
    const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
    let originHost: string | null = null;
    try {
      originHost = new URL(origin).host;
    } catch {
      originHost = null;
    }
    if (!host || originHost !== host) {
      return failure(403, "FORBIDDEN", "This request didn't come from the S@H portal.");
    }
  }
  return null;
}

/** The browser details the API should see (rate limits are per address; sessions list the device). */
export function clientHeaders(request: NextRequest): Record<string, string> {
  const headers: Record<string, string> = {};
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) headers["X-Forwarded-For"] = forwarded;
  const agent = request.headers.get("user-agent");
  if (agent) headers["User-Agent"] = agent;
  return { ...headers, ...portalHeaders(forwarded) };
}
