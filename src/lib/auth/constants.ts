// Names and limits shared by the proxy, the session route handlers and the server helpers.
// Nothing here imports Next.js, so it is safe everywhere (including tests).

/** Short-lived access token (httpOnly cookie). The API checks it on every call. */
export const ACCESS_COOKIE = "sah_at";

/** Long-lived refresh token (httpOnly cookie, only ever sent to SESSION_API_PATH). */
export const REFRESH_COOKIE = "sah_rt";

/** The refresh cookie is scoped to this path, so the browser sends it to the session handlers and nowhere else. */
export const SESSION_API_PATH = "/api/session";

/**
 * The access cookie is dropped this long before the token itself runs out, so a request never carries a token that
 * dies halfway through rendering (the proxy then sends the person through /api/session/refresh).
 */
export const ACCESS_EXPIRY_MARGIN_SECONDS = 30;

/** How long the browser keeps the refresh cookie. The API enforces the real limits (72 h idle, 30 days in total). */
export const REFRESH_COOKIE_MAX_AGE_SECONDS = 30 * 24 * 60 * 60;

/** Set by the proxy so server code can tell which page a request was for (used when sending someone back after sign-in). */
export const PATH_HEADER = "x-sah-path";

/**
 * A server action (a POST with a `Next-Action` header) that reached the proxy with no usable access token never runs:
 * the proxy turns it away with a 401 and leaves this short-lived, script-readable note (it holds no secret – just "1").
 * The browser code then knows the action did NOT run, renews the session and sends it once more (lib/action-retry.ts).
 * The proxy can't renew the session itself: the refresh cookie is only ever sent to /api/session/*.
 */
export const ACTION_BLOCKED_COOKIE = "sah_action_blocked";
export const ACTION_BLOCKED_MAX_AGE_SECONDS = 30;
