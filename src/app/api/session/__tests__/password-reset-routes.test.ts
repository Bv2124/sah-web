import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { API, apiError, jsonResponse, mockFetch, request, sentToApi } from "../../../../../tests/helpers";
import { POST as forgot } from "../forgot-password/route";
import { POST as reset } from "../reset-password/route";

beforeEach(() => {
  vi.stubEnv("API_URL", API);
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

const post = (path: string, body: unknown, headers: Record<string, string> = {}) => request(path, { method: "POST", body, headers });

describe("POST /api/session/forgot-password", () => {
  it("asks the API for a link, sends no cookies, and passes the visitor's address on for the API's rate limit", async () => {
    const fetch = mockFetch(jsonResponse({ ok: true }));
    const response = await forgot(post("/api/session/forgot-password", { email: " asha@example.test " }, { "x-forwarded-for": "203.0.113.9" }));

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ ok: true });
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(response.headers.getSetCookie()).toEqual([]);
    const sent = sentToApi(fetch);
    expect(sent.url).toBe(`${API}/api/auth/forgot-password`);
    expect(sent.body).toEqual({ email: "asha@example.test" });
    expect(sent.headers.get("x-forwarded-for")).toBe("203.0.113.9");
    expect(sent.headers.get("authorization")).toBeNull();
  });

  it("answers a missing email without calling the API", async () => {
    const fetch = mockFetch();
    const response = await forgot(post("/api/session/forgot-password", { email: "" }));
    expect(response.status).toBe(400);
    expect(((await response.json()) as { error: { fields: Record<string, string> } }).error.fields).toEqual({ email: "Enter your email." });
    expect(fetch).not.toHaveBeenCalled();
  });

  it("passes the API's refusals on (for example the rate limit)", async () => {
    mockFetch(apiError(429, "RATE_LIMITED", "Too many attempts. Please wait a few minutes and try again."));
    const response = await forgot(post("/api/session/forgot-password", { email: "a@b.test" }));
    expect(response.status).toBe(429);
  });

  it("refuses a request another website made", async () => {
    const fetch = mockFetch();
    const response = await forgot(post("/api/session/forgot-password", { email: "a@b.test" }, { "sec-fetch-site": "cross-site" }));
    expect(response.status).toBe(403);
    expect(fetch).not.toHaveBeenCalled();
  });
});

describe("POST /api/session/reset-password", () => {
  const body = { token: "t".repeat(43), newPassword: "Fresh@98765" };

  it("sends the token and new password to the API and answers ok", async () => {
    const fetch = mockFetch(jsonResponse({ ok: true }));
    const response = await reset(post("/api/session/reset-password", body));
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ ok: true });
    expect(response.headers.getSetCookie()).toEqual([]);
    expect(sentToApi(fetch).url).toBe(`${API}/api/auth/reset-password`);
    expect(sentToApi(fetch).body).toEqual(body);
  });

  it("answers missing fields without calling the API", async () => {
    const fetch = mockFetch();
    const response = await reset(post("/api/session/reset-password", { token: "", newPassword: "" }));
    expect(response.status).toBe(400);
    expect(((await response.json()) as { error: { fields: Record<string, string> } }).error.fields).toEqual({
      token: "This reset link isn't complete.",
      newPassword: "Choose a new password.",
    });
    expect(fetch).not.toHaveBeenCalled();
  });

  it("passes on a used or expired link and a weak password exactly as the API said them", async () => {
    mockFetch(
      apiError(400, "RESET_LINK_INVALID", "This reset link has expired or was already used. Please ask for a new one."),
      apiError(400, "VALIDATION_ERROR", "Please check the highlighted details.", { fields: { newPassword: "Include at least one number." } }),
    );
    const used = await reset(post("/api/session/reset-password", body));
    expect(used.status).toBe(400);
    expect(((await used.json()) as { error: { code: string } }).error.code).toBe("RESET_LINK_INVALID");
    const weak = await reset(post("/api/session/reset-password", body));
    expect(((await weak.json()) as { error: { fields: Record<string, string> } }).error.fields.newPassword).toBe("Include at least one number.");
  });
});
