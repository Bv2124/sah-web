import { NextResponse } from "next/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { fakeJwt, setCookies } from "../../../../tests/helpers";
import { clearSessionCookies, setSessionCookies } from "../cookies";

afterEach(() => vi.unstubAllEnvs());

const NOW = Date.UTC(2026, 11, 8, 10, 0, 0);

describe("setSessionCookies", () => {
  const tokens = { accessToken: fakeJwt(900, NOW), refreshToken: "refresh-abc" };

  it("makes both cookies httpOnly and sameSite=lax", () => {
    const response = NextResponse.json({});
    setSessionCookies(response, tokens, NOW);
    for (const line of Object.values(setCookies(response))) {
      expect(line).toMatch(/HttpOnly/i);
      expect(line).toMatch(/SameSite=lax/i);
    }
  });

  it("lets the access cookie live as long as the token, less the safety margin", () => {
    const response = NextResponse.json({});
    setSessionCookies(response, tokens, NOW);
    const line = setCookies(response)["sah_at"] ?? "";
    expect(line).toMatch(/Max-Age=870/);
    expect(line).toMatch(/Path=\//);
  });

  it("only ever sends the refresh cookie to the session handlers", () => {
    const response = NextResponse.json({});
    setSessionCookies(response, tokens, NOW);
    expect(setCookies(response)["sah_rt"]).toMatch(/Path=\/api\/session(;|$)/);
  });

  it("marks the cookies Secure in production", () => {
    vi.stubEnv("NODE_ENV", "production");
    const response = NextResponse.json({});
    setSessionCookies(response, tokens, NOW);
    for (const line of Object.values(setCookies(response))) expect(line).toMatch(/Secure/i);
  });

  it("leaves Secure off in development, and lets SESSION_COOKIE_SECURE decide", () => {
    vi.stubEnv("NODE_ENV", "development");
    const dev = NextResponse.json({});
    setSessionCookies(dev, tokens, NOW);
    expect(setCookies(dev)["sah_at"]).not.toMatch(/Secure/i);

    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("SESSION_COOKIE_SECURE", "false"); // `next start` over plain http on a laptop
    const local = NextResponse.json({});
    setSessionCookies(local, tokens, NOW);
    expect(setCookies(local)["sah_at"]).not.toMatch(/Secure/i);
  });
});

describe("clearSessionCookies", () => {
  it("expires both cookies on the same paths they were set on", () => {
    const response = NextResponse.json({});
    clearSessionCookies(response);
    const cookies = setCookies(response);
    expect(cookies["sah_at"]).toMatch(/Max-Age=0/);
    expect(cookies["sah_at"]).toMatch(/Path=\//);
    expect(cookies["sah_rt"]).toMatch(/Max-Age=0/);
    expect(cookies["sah_rt"]).toMatch(/Path=\/api\/session/);
  });
});
