import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { API, apiError, authResult, jsonResponse, mockFetch, sentToApi } from "../../../../tests/helpers";
import { forgetRotations, rotateSession } from "../rotate";

beforeEach(() => {
  vi.stubEnv("API_URL", API);
  forgetRotations();
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("rotateSession", () => {
  it("trades the refresh token and passes the browser's details on", async () => {
    const fetch = mockFetch(jsonResponse(authResult()));
    const result = await rotateSession("old-token", { headers: { "X-Forwarded-For": "203.0.113.9" } });
    expect(result.refreshToken).toBe("refresh-new");
    const sent = sentToApi(fetch);
    expect(sent.url).toBe("http://api.test/api/auth/refresh");
    expect(sent.body).toEqual({ refreshToken: "old-token" });
    expect(sent.headers.get("x-forwarded-for")).toBe("203.0.113.9");
  });

  it("shares one call between requests that arrive together with the same token", async () => {
    const fetch = mockFetch(jsonResponse(authResult()));
    const [a, b, c] = await Promise.all([rotateSession("same"), rotateSession("same"), rotateSession("same")]);
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(b).toBe(a);
    expect(c).toBe(a);
  });

  it("still serves the same answer to a straggler that arrives just after", async () => {
    const fetch = mockFetch(jsonResponse(authResult()));
    const first = await rotateSession("same");
    const late = await rotateSession("same");
    expect(late).toBe(first);
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it("does not mix up different tokens", async () => {
    const fetch = mockFetch(jsonResponse(authResult({ refreshToken: "one" })), jsonResponse(authResult({ refreshToken: "two" })));
    const [a, b] = await Promise.all([rotateSession("token-a"), rotateSession("token-b")]);
    expect(fetch).toHaveBeenCalledTimes(2);
    expect([a.refreshToken, b.refreshToken].sort()).toEqual(["one", "two"]);
  });

  it("does not remember a failure: the next request tries again", async () => {
    const fetch = mockFetch(apiError(401, "UNAUTHENTICATED", "Ended."), jsonResponse(authResult()));
    await expect(rotateSession("tok")).rejects.toMatchObject({ status: 401 });
    await expect(rotateSession("tok")).resolves.toMatchObject({ refreshToken: "refresh-new" });
    expect(fetch).toHaveBeenCalledTimes(2);
  });
});
