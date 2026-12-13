import { describe, expect, it } from "vitest";
import { fakeJwt, request } from "../../tests/helpers";
import { proxy } from "../proxy";

const signedIn = { sah_at: fakeJwt(600) };
const lapsed = { sah_at: fakeJwt(-10) };

/** Where a redirect goes, without the host (the proxy must use an absolute address; see proxy.ts). */
const goesTo = (response: Response) => {
  const location = response.headers.get("location");
  if (!location) return null;
  const url = new URL(location);
  return `${url.pathname}${url.search}`;
};

/** True when the proxy let the request through to the page. */
const passes = (response: Response) => response.headers.get("x-middleware-next") === "1";

describe("proxy", () => {
  it.each(["/login", "/api/health", "/api/session/login", "/api/session/logout", "/api/session/refresh"])(
    "lets anyone reach %s",
    (path) => {
      expect(passes(proxy(request(path)))).toBe(true);
    },
  );

  it("lets a signed-in visitor through to a portal page", () => {
    expect(passes(proxy(request("/services", { cookies: signedIn })))).toBe(true);
  });

  it("sends a visitor with no token through the refresh, remembering the page", () => {
    const response = proxy(request("/services?scope=past"));
    expect(response.status).toBe(307);
    expect(goesTo(response)).toBe("/api/session/refresh?next=%2Fservices%3Fscope%3Dpast");
  });

  it("does the same when the access token has run out", () => {
    const response = proxy(request("/people", { cookies: lapsed }));
    expect(response.status).toBe(307);
    expect(goesTo(response)).toBe("/api/session/refresh?next=%2Fpeople");
  });

  it("treats a garbage token as no token", () => {
    expect(proxy(request("/people", { cookies: { sah_at: "garbage" } })).status).toBe(307);
  });

  it("protects the home page too", () => {
    expect(proxy(request("/")).status).toBe(307);
  });

  it("redirects to an absolute address on the same host (Next.js rejects a relative one in the proxy)", () => {
    const location = proxy(request("/services")).headers.get("location") ?? "";
    expect(location).toBe("http://portal.test/api/session/refresh?next=%2Fservices");
  });

  it("never lets a redirect be cached", () => {
    expect(proxy(request("/services")).headers.get("cache-control")).toBe("no-store");
  });

  it("answers code that calls a protected API route with a plain 401, not a redirect", async () => {
    const response = proxy(request("/api/session/socket-token", { method: "POST" }));
    expect(response.status).toBe(401);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(await response.json()).toEqual({ error: { code: "UNAUTHENTICATED", message: "Please sign in to continue." } });
  });

  it("does not take the refresh token as proof of sign-in", () => {
    expect(proxy(request("/services", { cookies: { sah_rt: "refresh" } })).status).toBe(307);
  });

  it("tells server code which page was asked for, and ignores a value the browser made up", () => {
    const response = proxy(request("/services?scope=past", { cookies: signedIn, headers: { "x-sah-path": "/evil" } }));
    expect(response.headers.get("x-middleware-request-x-sah-path")).toBe("/services?scope=past");
  });
});
