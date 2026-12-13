import "server-only";

const LOCAL_API = "http://localhost:4000";

/**
 * Where the portal's server reaches the API (no trailing slash). Set API_URL in the environment (web/.env.example).
 * In production a missing value is a mistake worth stopping for, not something to quietly point at localhost.
 */
export function apiBaseUrl(): string {
  const configured = process.env.API_URL?.trim();
  if (!configured) {
    if (process.env.NODE_ENV === "production") {
      throw new Error("API_URL is not set. Copy web/.env.example and set it to the address of the S@H API.");
    }
    return LOCAL_API;
  }
  return configured.replace(/\/+$/, "");
}

/** Whether session cookies are marked Secure. On in production; SESSION_COOKIE_SECURE=false allows `next start` over plain http locally. */
export function cookieSecure(): boolean {
  const override = process.env.SESSION_COOKIE_SECURE?.trim().toLowerCase();
  if (override === "true") return true;
  if (override === "false") return false;
  return process.env.NODE_ENV === "production";
}
