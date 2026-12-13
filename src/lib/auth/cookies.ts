import "server-only";
import type { NextResponse } from "next/server";
import { cookieSecure } from "../env";
import { ACCESS_COOKIE, REFRESH_COOKIE, REFRESH_COOKIE_MAX_AGE_SECONDS, SESSION_API_PATH } from "./constants";
import { usableSeconds } from "./tokens";

export interface SessionTokens {
  accessToken: string;
  refreshToken: string;
}

// Both cookies are httpOnly (page scripts can't read them), sameSite=lax and Secure in production (web/CLAUDE.md).
const base = () => ({ httpOnly: true, sameSite: "lax" as const, secure: cookieSecure() });

/**
 * Stores a new session on a response. The access cookie lives as long as the token (less a safety margin);
 * the refresh cookie is only ever sent to /api/session/*.
 */
export function setSessionCookies(response: NextResponse, tokens: SessionTokens, nowMs: number = Date.now()): void {
  response.cookies.set(ACCESS_COOKIE, tokens.accessToken, {
    ...base(),
    path: "/",
    maxAge: Math.max(1, usableSeconds(tokens.accessToken, nowMs)),
  });
  response.cookies.set(REFRESH_COOKIE, tokens.refreshToken, {
    ...base(),
    path: SESSION_API_PATH,
    maxAge: REFRESH_COOKIE_MAX_AGE_SECONDS,
  });
}

/** Signs the browser out: expires both cookies (same path and flags, or the browser keeps them). */
export function clearSessionCookies(response: NextResponse): void {
  response.cookies.set(ACCESS_COOKIE, "", { ...base(), path: "/", maxAge: 0 });
  response.cookies.set(REFRESH_COOKIE, "", { ...base(), path: SESSION_API_PATH, maxAge: 0 });
}
