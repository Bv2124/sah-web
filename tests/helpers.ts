import { NextRequest } from "next/server";
import { vi } from "vitest";
import type { AuthResult, User } from "@/types/api";

export const API = "http://api.test";

const b64url = (value: unknown) => Buffer.from(JSON.stringify(value)).toString("base64url");

/** A made-up token shaped like a JWT. The signature is a placeholder: nothing in the portal checks it (the API does). */
export function fakeJwt(expiresInSeconds: number, nowMs: number = Date.now()): string {
  return `${b64url({ alg: "none" })}.${b64url({ exp: Math.floor(nowMs / 1000) + expiresInSeconds })}.signature`;
}

export const jsonResponse = (body: unknown, status = 200): Response =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

export const apiError = (status: number, code: string, message: string, extra: Record<string, unknown> = {}): Response =>
  jsonResponse({ error: { code, message, ...extra } }, status);

export const person = (overrides: Partial<User> = {}): User => ({
  id: "user_1",
  name: "Demo Admin",
  email: "admin@sah.test",
  phone: "+919876543210",
  role: "ADMIN",
  regionId: null,
  region: null,
  ...overrides,
});

export const authResult = (overrides: Partial<AuthResult> = {}): AuthResult => ({
  accessToken: fakeJwt(900),
  refreshToken: "refresh-new",
  user: person(),
  ...overrides,
});

/** Replaces `fetch` for one test. Returns the mock so the test can inspect the calls. */
export function mockFetch(...responses: Array<Response | Error | (() => Response | Promise<Response>)>) {
  const queue = [...responses];
  const mock = vi.fn<typeof fetch>(async () => {
    const next = queue.shift();
    if (next === undefined) throw new Error("Unexpected extra fetch call");
    if (next instanceof Error) throw next;
    return typeof next === "function" ? next() : next;
  });
  vi.stubGlobal("fetch", mock);
  return mock;
}

/** What the portal's server sent to the API on the n-th call. */
export function sentToApi(mock: ReturnType<typeof mockFetch>, call = 0) {
  const [url, init] = mock.mock.calls[call] as unknown as [string, RequestInit];
  return {
    url,
    method: init.method,
    headers: new Headers(init.headers),
    body: typeof init.body === "string" ? (JSON.parse(init.body) as unknown) : undefined,
  };
}

export function request(
  path: string,
  options: { method?: string; headers?: Record<string, string>; cookies?: Record<string, string>; body?: unknown } = {},
): NextRequest {
  const headers = new Headers({ host: "portal.test", ...options.headers });
  if (options.cookies) {
    headers.set("cookie", Object.entries(options.cookies).map(([name, value]) => `${name}=${value}`).join("; "));
  }
  if (options.body !== undefined) headers.set("content-type", "application/json");
  return new NextRequest(`http://portal.test${path}`, {
    method: options.method ?? "GET",
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });
}

/** The Set-Cookie headers of a response, by cookie name. */
export function setCookies(response: Response): Record<string, string> {
  const result: Record<string, string> = {};
  for (const line of response.headers.getSetCookie()) {
    const name = line.split("=")[0] ?? "";
    result[name] = line;
  }
  return result;
}
