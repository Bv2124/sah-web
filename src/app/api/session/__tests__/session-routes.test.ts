import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { API, apiError, authResult, fakeJwt, jsonResponse, mockFetch, person, request, sentToApi, setCookies } from "../../../../../tests/helpers";
import { forgetRotations } from "@/lib/auth/rotate";
import { POST as changePassword } from "../change-password/route";
import { POST as login } from "../login/route";
import { POST as logout } from "../logout/route";
import { GET as refreshGet, POST as refreshPost } from "../refresh/route";
import { POST as socketToken } from "../socket-token/route";

beforeEach(() => {
  vi.stubEnv("API_URL", API);
  forgetRotations();
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

const credentials = { email: "admin@sah.test", password: "not-a-real-password" };

describe("POST /api/session/login", () => {
  it("signs in and keeps the tokens in httpOnly cookies – the browser only receives the person", async () => {
    const fetch = mockFetch(jsonResponse(authResult()));
    const response = await login(request("/api/session/login", { method: "POST", body: credentials }));

    expect(response.status).toBe(200);
    const body = (await response.json()) as Record<string, unknown>;
    expect(body).toEqual({ user: person(), redirectTo: "/dashboard" });
    expect(JSON.stringify(body)).not.toMatch(/refresh-new|signature/);

    const cookies = setCookies(response);
    expect(cookies["sah_at"]).toMatch(/HttpOnly/i);
    expect(cookies["sah_rt"]).toMatch(/HttpOnly/i);
    expect(cookies["sah_rt"]).toMatch(/refresh-new/);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(sentToApi(fetch).body).toEqual(credentials);
  });

  it("sends clients, technicians and trainees to My services", async () => {
    mockFetch(jsonResponse(authResult({ user: person({ role: "CLIENT" }) })));
    const response = await login(request("/api/session/login", { method: "POST", body: credentials }));
    expect(((await response.json()) as { redirectTo: string }).redirectTo).toBe("/my");
  });

  it("returns to the page the person was heading for, but only a page on this site", async () => {
    mockFetch(jsonResponse(authResult()), jsonResponse(authResult()));
    const back = await login(request("/api/session/login", { method: "POST", body: { ...credentials, next: "/services?scope=past" } }));
    expect(((await back.json()) as { redirectTo: string }).redirectTo).toBe("/services?scope=past");

    const evil = await login(request("/api/session/login", { method: "POST", body: { ...credentials, next: "//evil.test/x" } }));
    expect(((await evil.json()) as { redirectTo: string }).redirectTo).toBe("/dashboard");
  });

  it("passes the browser's address and device on to the API, for its rate limits and session list", async () => {
    const fetch = mockFetch(jsonResponse(authResult()));
    await login(request("/api/session/login", { method: "POST", body: credentials, headers: { "x-forwarded-for": "203.0.113.9", "user-agent": "TestBrowser/1" } }));
    const sent = sentToApi(fetch);
    expect(sent.headers.get("x-forwarded-for")).toBe("203.0.113.9");
    expect(sent.headers.get("user-agent")).toBe("TestBrowser/1");
  });

  it("answers a missing field without calling the API", async () => {
    const fetch = mockFetch();
    const response = await login(request("/api/session/login", { method: "POST", body: { email: "", password: "" } }));
    expect(response.status).toBe(400);
    const body = (await response.json()) as { error: { code: string; fields: Record<string, string> } };
    expect(body.error.code).toBe("VALIDATION_ERROR");
    expect(body.error.fields).toEqual({ email: "Enter your email.", password: "Enter your password." });
    expect(fetch).not.toHaveBeenCalled();
  });

  it("answers a body that isn't JSON with a 400", async () => {
    mockFetch();
    const bad = request("/api/session/login", { method: "POST" });
    const response = await login(bad);
    expect(response.status).toBe(400);
  });

  it("passes a wrong password through and sets no cookies", async () => {
    mockFetch(apiError(401, "INVALID_CREDENTIALS", "Email or password is wrong."));
    const response = await login(request("/api/session/login", { method: "POST", body: credentials }));
    expect(response.status).toBe(401);
    expect(((await response.json()) as { error: { message: string } }).error.message).toBe("Email or password is wrong.");
    expect(setCookies(response)).toEqual({});
  });

  it("passes a turned-off account and rate limiting through", async () => {
    mockFetch(apiError(403, "ACCOUNT_DISABLED", "This account has been turned off. Please contact S@H."), apiError(429, "RATE_LIMITED", "Too many attempts."));
    expect((await login(request("/api/session/login", { method: "POST", body: credentials }))).status).toBe(403);
    expect((await login(request("/api/session/login", { method: "POST", body: credentials }))).status).toBe(429);
  });

  it("says so, plainly, when the API can't be reached", async () => {
    mockFetch(new TypeError("fetch failed"));
    const response = await login(request("/api/session/login", { method: "POST", body: credentials }));
    expect(response.status).toBe(503);
    expect(((await response.json()) as { error: { message: string } }).error.message).toMatch(/can't reach/i);
  });

  it("refuses a request that another website made", async () => {
    const fetch = mockFetch();
    const attempts: Record<string, string>[] = [{ "sec-fetch-site": "cross-site" }, { origin: "https://evil.test" }];
    for (const headers of attempts) {
      const response = await login(request("/api/session/login", { method: "POST", body: credentials, headers }));
      expect(response.status).toBe(403);
    }
    expect(fetch).not.toHaveBeenCalled();
  });

  it("accepts a request from its own pages", async () => {
    mockFetch(jsonResponse(authResult()), jsonResponse(authResult()));
    const sameSite = await login(request("/api/session/login", { method: "POST", body: credentials, headers: { "sec-fetch-site": "same-origin" } }));
    expect(sameSite.status).toBe(200);
    const sameOrigin = await login(request("/api/session/login", { method: "POST", body: credentials, headers: { origin: "http://portal.test" } }));
    expect(sameOrigin.status).toBe(200);
  });

  it("uses the forwarded host when behind a reverse proxy", async () => {
    mockFetch(jsonResponse(authResult()));
    const response = await login(
      request("/api/session/login", {
        method: "POST",
        body: credentials,
        headers: { origin: "https://portal.example", "x-forwarded-host": "portal.example" },
      }),
    );
    expect(response.status).toBe(200);
  });
});

describe("GET /api/session/refresh (the proxy sends people here)", () => {
  it("signs a person back in quietly and returns them to their page", async () => {
    const fetch = mockFetch(jsonResponse(authResult()));
    const response = await refreshGet(request("/api/session/refresh?next=%2Fservices%3Fscope%3Dpast", { cookies: { sah_rt: "old-refresh" } }));
    expect(response.status).toBe(307);
    expect(response.headers.get("location")).toBe("/services?scope=past");
    expect(setCookies(response)["sah_rt"]).toMatch(/refresh-new/);
    expect(sentToApi(fetch).body).toEqual({ refreshToken: "old-refresh" });
  });

  it("goes to the sign-in page when there is no refresh token", async () => {
    mockFetch();
    const response = await refreshGet(request("/api/session/refresh?next=%2Fpeople"));
    expect(response.headers.get("location")).toBe("/login?next=%2Fpeople");
    expect(setCookies(response)["sah_at"]).toMatch(/Max-Age=0/);
  });

  it("doesn't give up on the first 401: it keeps the cookies and sends the browser back once (another request may have renewed the session first)", async () => {
    mockFetch(apiError(401, "UNAUTHENTICATED", "Your session has ended. Please sign in again."));
    const response = await refreshGet(request("/api/session/refresh?next=%2Fpeople%3Ftab%3Dx", { cookies: { sah_rt: "old" } }));
    expect(response.status).toBe(307);
    expect(response.headers.get("location")).toBe("/api/session/refresh?next=%2Fpeople%3Ftab%3Dx&retry=1");
    expect(setCookies(response)).toEqual({}); // clearing here could wipe the cookies the winning request just set
  });

  it("on the second try, with the new cookie, signs the person back in", async () => {
    mockFetch(jsonResponse(authResult()));
    const response = await refreshGet(request("/api/session/refresh?next=%2Fpeople&retry=1", { cookies: { sah_rt: "renewed-by-the-other-request" } }));
    expect(response.headers.get("location")).toBe("/people");
    expect(setCookies(response)["sah_rt"]).toMatch(/refresh-new/);
  });

  it("goes to the sign-in page and clears the cookies when the session has really ended (a 401 on the retry too)", async () => {
    mockFetch(apiError(401, "UNAUTHENTICATED", "Your session has ended. Please sign in again."));
    const response = await refreshGet(request("/api/session/refresh?next=%2Fpeople&retry=1", { cookies: { sah_rt: "old" } }));
    expect(response.headers.get("location")).toBe("/login?next=%2Fpeople&reason=expired");
    expect(setCookies(response)["sah_rt"]).toMatch(/Max-Age=0/);
  });

  it("refuses to renew for a request another website embedded (an image, a frame), but not for a link followed from elsewhere", async () => {
    const fetch = mockFetch();
    const embedded = await refreshGet(
      request("/api/session/refresh?next=%2Fpeople", { cookies: { sah_rt: "old" }, headers: { "sec-fetch-site": "cross-site", "sec-fetch-mode": "no-cors" } }),
    );
    expect(embedded.status).toBe(403);
    expect(fetch).not.toHaveBeenCalled();

    mockFetch(jsonResponse(authResult()));
    const link = await refreshGet(
      request("/api/session/refresh?next=%2Fpeople", { cookies: { sah_rt: "old" }, headers: { "sec-fetch-site": "cross-site", "sec-fetch-mode": "navigate" } }),
    );
    expect(link.headers.get("location")).toBe("/people");
    const typed = await refreshGet(request("/api/session/refresh?next=%2Fpeople", { cookies: { sah_rt: "old2" }, headers: { "sec-fetch-site": "none" } }));
    expect(typed.status).toBe(307);
  });

  it("clears the cookies for a token the API can't even read (a damaged cookie)", async () => {
    mockFetch(apiError(400, "VALIDATION_ERROR", "Please check the highlighted details."));
    const response = await refreshGet(request("/api/session/refresh?next=%2Fpeople", { cookies: { sah_rt: "damaged" } }));
    expect(response.headers.get("location")).toBe("/login?next=%2Fpeople&reason=expired");
    expect(setCookies(response)["sah_rt"]).toMatch(/Max-Age=0/);
  });

  it("clears the cookies for a turned-off account too", async () => {
    mockFetch(apiError(403, "ACCOUNT_DISABLED", "Turned off."));
    const response = await refreshGet(request("/api/session/refresh", { cookies: { sah_rt: "old" } }));
    expect(response.headers.get("location")).toContain("reason=expired");
    expect(setCookies(response)["sah_rt"]).toMatch(/Max-Age=0/);
  });

  it("keeps the cookies when the API is only unreachable, so a retry still works", async () => {
    mockFetch(new TypeError("fetch failed"));
    const response = await refreshGet(request("/api/session/refresh?next=%2Fpeople", { cookies: { sah_rt: "old" } }));
    expect(response.headers.get("location")).toBe("/login?next=%2Fpeople&reason=unavailable");
    expect(setCookies(response)).toEqual({});
  });

  it.each(["//evil.test", "https://evil.test", "/login", "/api/session/logout"])("will not send anyone to %s", async (next) => {
    mockFetch(jsonResponse(authResult()));
    const response = await refreshGet(request(`/api/session/refresh?next=${encodeURIComponent(next)}`, { cookies: { sah_rt: "old" } }));
    expect(response.headers.get("location")).toBe("/");
  });

  it("makes one call to the API when several requests arrive with the same refresh token", async () => {
    const fetch = mockFetch(jsonResponse(authResult()));
    const make = () => refreshGet(request("/api/session/refresh?next=%2Fa", { cookies: { sah_rt: "same" } }));
    const responses = await Promise.all([make(), make(), make()]);
    expect(fetch).toHaveBeenCalledTimes(1);
    for (const response of responses) expect(setCookies(response)["sah_rt"]).toMatch(/refresh-new/);
  });
});

describe("POST /api/session/refresh", () => {
  it("renews the cookies and answers ok", async () => {
    mockFetch(jsonResponse(authResult()));
    const response = await refreshPost(request("/api/session/refresh", { method: "POST", cookies: { sah_rt: "old" } }));
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ ok: true });
    expect(setCookies(response)["sah_at"]).toMatch(/HttpOnly/i);
  });

  it("answers 401 without a refresh token", async () => {
    const response = await refreshPost(request("/api/session/refresh", { method: "POST" }));
    expect(response.status).toBe(401);
  });

  it("answers 401 but leaves the cookies alone (another request may have renewed the session first; the next page visit settles it)", async () => {
    mockFetch(apiError(401, "UNAUTHENTICATED", "Ended."));
    const response = await refreshPost(request("/api/session/refresh", { method: "POST", cookies: { sah_rt: "old" } }));
    expect(response.status).toBe(401);
    expect(setCookies(response)).toEqual({});
  });

  it("clears the cookies for a turned-off account", async () => {
    mockFetch(apiError(403, "ACCOUNT_DISABLED", "Turned off."));
    const response = await refreshPost(request("/api/session/refresh", { method: "POST", cookies: { sah_rt: "old" } }));
    expect(response.status).toBe(403);
    expect(setCookies(response)["sah_rt"]).toMatch(/Max-Age=0/);
  });

  it("keeps the cookies when the API is unreachable", async () => {
    mockFetch(new TypeError("fetch failed"));
    const response = await refreshPost(request("/api/session/refresh", { method: "POST", cookies: { sah_rt: "old" } }));
    expect(response.status).toBe(503);
    expect(setCookies(response)).toEqual({});
  });

  it("refuses a request that another website made", async () => {
    const response = await refreshPost(request("/api/session/refresh", { method: "POST", cookies: { sah_rt: "old" }, headers: { "sec-fetch-site": "cross-site" } }));
    expect(response.status).toBe(403);
  });
});

describe("POST /api/session/logout", () => {
  it("ends the session at the API, clears the cookies and lands on the sign-in page", async () => {
    const fetch = mockFetch(jsonResponse({ ok: true }));
    const response = await logout(request("/api/session/logout", { method: "POST", cookies: { sah_at: fakeJwt(600), sah_rt: "my-refresh" } }));

    expect(response.status).toBe(303);
    expect(response.headers.get("location")).toBe("/login");
    const cookies = setCookies(response);
    expect(cookies["sah_at"]).toMatch(/Max-Age=0/);
    expect(cookies["sah_rt"]).toMatch(/Max-Age=0/);

    const sent = sentToApi(fetch);
    expect(sent.url).toBe("http://api.test/api/auth/logout");
    expect(sent.body).toEqual({ refreshToken: "my-refresh" });
    expect(sent.headers.get("authorization")).toMatch(/^Bearer /);
  });

  it("renews the session first when the access token has lapsed, so the right session is the one that ends", async () => {
    const fetch = mockFetch(jsonResponse(authResult({ accessToken: fakeJwt(900), refreshToken: "rotated" })), jsonResponse({ ok: true }));
    const response = await logout(request("/api/session/logout", { method: "POST", cookies: { sah_rt: "stale-refresh" } }));
    expect(response.status).toBe(303);
    expect(sentToApi(fetch, 0).url).toBe("http://api.test/api/auth/refresh");
    expect(sentToApi(fetch, 1).url).toBe("http://api.test/api/auth/logout");
    expect(sentToApi(fetch, 1).body).toEqual({ refreshToken: "rotated" });
  });

  it("signs this browser out even when the API can't be reached", async () => {
    mockFetch(new TypeError("fetch failed"));
    const response = await logout(request("/api/session/logout", { method: "POST", cookies: { sah_at: fakeJwt(600), sah_rt: "my-refresh" } }));
    expect(response.status).toBe(303);
    expect(setCookies(response)["sah_rt"]).toMatch(/Max-Age=0/);
  });

  it("still lands on the sign-in page with no cookies at all", async () => {
    const fetch = mockFetch();
    const response = await logout(request("/api/session/logout", { method: "POST" }));
    expect(response.headers.get("location")).toBe("/login");
    expect(fetch).not.toHaveBeenCalled();
  });

  it("refuses a request that another website made", async () => {
    const response = await logout(request("/api/session/logout", { method: "POST", headers: { "sec-fetch-site": "cross-site" } }));
    expect(response.status).toBe(403);
  });
});

describe("POST /api/session/socket-token", () => {
  it("returns the API's short-lived token, using the access cookie", async () => {
    const access = fakeJwt(600);
    const fetch = mockFetch(jsonResponse({ token: "socket-abc", expiresInSeconds: 300 }));
    const response = await socketToken(request("/api/session/socket-token", { method: "POST", cookies: { sah_at: access } }));
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ token: "socket-abc", expiresInSeconds: 300 });
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(sentToApi(fetch).headers.get("authorization")).toBe(`Bearer ${access}`);
  });

  it("answers 401 with no access cookie", async () => {
    const fetch = mockFetch();
    const response = await socketToken(request("/api/session/socket-token", { method: "POST" }));
    expect(response.status).toBe(401);
    expect(fetch).not.toHaveBeenCalled();
  });

  it("passes the API's 401 on, so the page can renew the session", async () => {
    mockFetch(apiError(401, "UNAUTHENTICATED", "Please sign in to continue."));
    const response = await socketToken(request("/api/session/socket-token", { method: "POST", cookies: { sah_at: fakeJwt(600) } }));
    expect(response.status).toBe(401);
  });

  it("refuses a request that another website made", async () => {
    const response = await socketToken(request("/api/session/socket-token", { method: "POST", cookies: { sah_at: fakeJwt(600) }, headers: { "sec-fetch-site": "cross-site" } }));
    expect(response.status).toBe(403);
  });
});

describe("signing out when renewal fails", () => {
  it("still ends the session at the API with the refresh token", async () => {
    const fetch = mockFetch(apiError(429, "RATE_LIMITED", "Wait."), jsonResponse({ ok: true }));
    const response = await logout(request("/api/session/logout", { method: "POST", cookies: { sah_rt: "my-refresh" } }));
    expect(response.status).toBe(303);
    expect(fetch).toHaveBeenCalledTimes(2);
    expect(String(fetch.mock.calls[1]![0])).toBe(`${API}/api/auth/logout`);
    expect(JSON.parse(String(fetch.mock.calls[1]![1]!.body))).toEqual({ refreshToken: "my-refresh" });
  });
});

describe("POST /api/session/change-password", () => {
  const passwords = { currentPassword: "temporary-pass-1", newPassword: "chosen-pass-2" };

  it("holds someone on a temporary password to the change screen at sign-in", async () => {
    mockFetch(jsonResponse(authResult({ user: person({ mustChangePassword: true }) })));
    const response = await login(request("/api/session/login", { method: "POST", body: { ...credentials, next: "/services" } }));
    expect(((await response.json()) as { redirectTo: string }).redirectTo).toBe("/change-password");
  });

  it("sends both passwords with this session's tokens", async () => {
    const fetch = mockFetch(jsonResponse({ ok: true }));
    const access = fakeJwt(600);
    const response = await changePassword(
      request("/api/session/change-password", { method: "POST", body: passwords, cookies: { sah_at: access, sah_rt: "refresh-old" } }),
    );
    expect(response.status).toBe(200);
    expect(sentToApi(fetch).body).toEqual({ ...passwords, refreshToken: "refresh-old" });
    expect(sentToApi(fetch).headers.get("authorization")).toBe(`Bearer ${access}`);
  });

  it("asks for a fresh sign-in without a session, without calling the API", async () => {
    const fetch = mockFetch();
    const response = await changePassword(request("/api/session/change-password", { method: "POST", body: passwords }));
    expect(response.status).toBe(401);
    expect(fetch).not.toHaveBeenCalled();
  });
});
