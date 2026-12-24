import { NextResponse, type NextRequest } from "next/server";
import { ACCESS_COOKIE, ACTION_BLOCKED_COOKIE, ACTION_BLOCKED_MAX_AGE_SECONDS, PATH_HEADER } from "@/lib/auth/constants";
import { isTokenUsable } from "@/lib/auth/tokens";
import { refreshUrl } from "@/lib/auth/urls";

// Route protection (web/CLAUDE.md). This is the *first* lock: it turns away visitors who hold no usable access token,
// before any page runs. It is deliberately cheap and does not call the API. The real checks happen where the data is –
// pages call requireUser()/requireStaff() and the API itself decides what each role may see.

/** Reachable without signing in. */
const PUBLIC_PATHS = [
  /^\/login$/,
  /^\/forgot-password$/,
  /^\/reset-password$/,
  /^\/api\/health$/,
  /^\/api\/session\/(?:login|logout|refresh|forgot-password|reset-password|change-password)$/,
];

const isPublic = (pathname: string) => PUBLIC_PATHS.some((pattern) => pattern.test(pathname));

export function proxy(request: NextRequest): NextResponse {
  const { pathname, search } = request.nextUrl;

  // Tell server code which page this is (the proxy is the one place that overwrites this header, so it can't be spoofed).
  const headers = new Headers(request.headers);
  headers.set(PATH_HEADER, `${pathname}${search}`);
  const pass = () => NextResponse.next({ request: { headers } });

  if (isPublic(pathname)) return pass();

  const access = request.cookies.get(ACCESS_COOKIE)?.value;
  if (access && isTokenUsable(access, Date.now(), 0)) return pass();

  // No usable access token. A server action (the browser's POST with a Next-Action header) must not be answered with a
  // redirect – the action would never run and the page couldn't tell why. It gets a 401 and a short-lived note saying
  // "this did not run", and the browser code renews the session and sends it again (lib/action-retry.ts). The proxy
  // can't renew the session itself: the refresh cookie is only ever sent to /api/session/*, never to a page's address.
  if (request.headers.has("next-action")) {
    const response = NextResponse.json(
      { error: { code: "UNAUTHENTICATED", message: "Please sign in to continue." } },
      { status: 401, headers: { "Cache-Control": "no-store" } },
    );
    response.cookies.set(ACTION_BLOCKED_COOKIE, "1", { path: "/", maxAge: ACTION_BLOCKED_MAX_AGE_SECONDS, sameSite: "lax", httpOnly: false });
    return response;
  }
  // Code calling an API route gets a plain 401…
  if (pathname.startsWith("/api/")) {
    return NextResponse.json(
      { error: { code: "UNAUTHENTICATED", message: "Please sign in to continue." } },
      { status: 401, headers: { "Cache-Control": "no-store" } },
    );
  }
  // …a person is sent through the refresh, which either signs them back in silently or lands on the sign-in page.
  // (Next.js requires an absolute address for a redirect made in the proxy, unlike in route handlers.)
  const response = NextResponse.redirect(new URL(refreshUrl(`${pathname}${search}`), request.url), 307);
  response.headers.set("Cache-Control", "no-store");
  return response;
}

export const config = {
  // Everything except Next's own assets and the kinds of file /public holds (images, fonts, text), by extension – not
  // "any path with a dot in it": a page address that happens to contain a dot (/people/ravi.k) still goes through the lock.
  // (Next reads this at build time, so it must be a plain string, not built from pieces.)
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|avif|ico|txt|xml|webmanifest|woff|woff2)$).*)"],
};
