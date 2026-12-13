import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { API, apiError, jsonResponse, mockFetch, sentToApi } from "../../../tests/helpers";
import { callApi } from "../api-core";
import { ApiError, readApiError } from "../api-error";

beforeEach(() => {
  vi.stubEnv("API_URL", `${API}/`);
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("callApi", () => {
  it("calls /api<path> on the configured server and returns the JSON", async () => {
    const fetch = mockFetch(jsonResponse({ ok: true }));
    await expect(callApi("/health")).resolves.toEqual({ ok: true });
    expect(sentToApi(fetch).url).toBe("http://api.test/api/health");
    expect(sentToApi(fetch).method).toBe("GET");
  });

  it("sends the token, a JSON body and the query (leaving empty values out)", async () => {
    const fetch = mockFetch(jsonResponse({ items: [] }));
    await callApi("/services", {
      method: "POST",
      token: "tok",
      body: { a: 1 },
      query: { scope: "past", cursor: undefined, status: "", limit: 20, flag: false },
      headers: { "X-Forwarded-For": "203.0.113.9" },
    });
    const sent = sentToApi(fetch);
    expect(sent.url).toBe("http://api.test/api/services?scope=past&limit=20&flag=false");
    expect(sent.headers.get("authorization")).toBe("Bearer tok");
    expect(sent.headers.get("content-type")).toBe("application/json");
    expect(sent.headers.get("x-forwarded-for")).toBe("203.0.113.9");
    expect(sent.body).toEqual({ a: 1 });
  });

  it("sends no Authorization header without a token", async () => {
    const fetch = mockFetch(jsonResponse({}));
    await callApi("/meta");
    expect(sentToApi(fetch).headers.has("authorization")).toBe(false);
  });

  it("never lets Next.js cache an API answer", async () => {
    const fetch = mockFetch(jsonResponse({}));
    await callApi("/meta");
    const init = fetch.mock.calls[0]?.[1] as unknown as RequestInit;
    expect(init.cache).toBe("no-store");
  });

  it("returns undefined for 204", async () => {
    mockFetch(new Response(null, { status: 204 }));
    await expect(callApi("/x", { method: "DELETE" })).resolves.toBeUndefined();
  });

  it("throws the API's error as an ApiError", async () => {
    mockFetch(apiError(422, "OUTSIDE_WINDOW", "Pick a time between 06:00 and 22:00.", { fields: { startTime: "Too early" } }));
    const error = await callApi("/services").catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({
      status: 422,
      code: "OUTSIDE_WINDOW",
      message: "Pick a time between 06:00 and 22:00.",
      fields: { startTime: "Too early" },
    });
  });

  it("reports an unreachable API in plain words", async () => {
    mockFetch(new TypeError("fetch failed"));
    const error = (await callApi("/meta").catch((e: unknown) => e)) as ApiError;
    expect(error).toBeInstanceOf(ApiError);
    expect(error.status).toBe(503);
    expect(error.code).toBe("API_UNREACHABLE");
    expect(error.message).toMatch(/can't reach/i);
  });

  it("treats a success body that isn't JSON as a server problem", async () => {
    mockFetch(new Response("<html>", { status: 200 }));
    const error = (await callApi("/meta").catch((e: unknown) => e)) as ApiError;
    expect(error.status).toBe(502);
    expect(error.code).toBe("BAD_RESPONSE");
  });

  it("fails clearly in production when API_URL is missing", async () => {
    vi.stubEnv("API_URL", "");
    vi.stubEnv("NODE_ENV", "production");
    mockFetch(jsonResponse({}));
    await expect(callApi("/meta")).rejects.toThrow(/API_URL is not set/);
  });

  it("falls back to the local API in development", async () => {
    vi.stubEnv("API_URL", "");
    vi.stubEnv("NODE_ENV", "development");
    const fetch = mockFetch(jsonResponse({}));
    await callApi("/meta");
    expect(sentToApi(fetch).url).toBe("http://localhost:4000/api/meta");
  });
});

describe("readApiError", () => {
  it("copes with an HTML error page from a gateway", async () => {
    const error = await readApiError(new Response("<h1>Bad gateway</h1>", { status: 502 }));
    expect(error).toMatchObject({ status: 502, code: "SERVER_ERROR" });
    expect(error.message).toMatch(/something went wrong on our side/i);
  });

  it("explains rate limiting without jargon", async () => {
    const error = await readApiError(new Response("", { status: 429 }));
    expect(error.message).toMatch(/too many attempts/i);
  });

  it("keeps retryAfterSeconds and drops non-text field values", async () => {
    const error = await readApiError(
      apiError(429, "RATE_LIMITED", "Slow down.", { retryAfterSeconds: 30, fields: { email: "bad", count: 3 } }),
    );
    expect(error.retryAfterSeconds).toBe(30);
    expect(error.fields).toEqual({ email: "bad" });
  });

  it("round-trips through toBody", () => {
    const error = new ApiError(400, "VALIDATION_ERROR", "Check the details.", { fields: { email: "Required" } });
    expect(error.toBody()).toEqual({ error: { code: "VALIDATION_ERROR", message: "Check the details.", fields: { email: "Required" } } });
  });
});

describe("readApiError – reasons", () => {
  it("keeps the plain-text reasons some refusals carry, and passes them on", async () => {
    const error = await readApiError(apiError(422, "NOT_ELIGIBLE_FOR_PROMOTION", "Not ready.", { reasons: ["Complete all trainings (1 of 2 done).", 7, "x"] }));
    expect(error.reasons).toEqual(["Complete all trainings (1 of 2 done).", "x"]);
    expect(error.toBody().error.reasons).toEqual(["Complete all trainings (1 of 2 done).", "x"]);
  });

  it("has none when there are none", async () => {
    const error = await readApiError(apiError(409, "INVALID_STATUS", "Already done."));
    expect(error.reasons).toBeUndefined();
    expect(error.toBody().error).not.toHaveProperty("reasons");
  });
});
