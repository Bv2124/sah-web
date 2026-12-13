// Where to send someone after signing in. The value comes from the address bar, so it must never be able to
// point at another website ("open redirect") or back into the sign-in plumbing.

const MAX_LENGTH = 500;
const BASE = "http://sah.invalid";
// Paths that must never be a "go back to" target: the sign-in page itself and the session handlers.
const BLOCKED = [/^\/login(?:[/?#]|$)/, /^\/api(?:[/?#]|$)/];

/** Returns `value` when it is a safe path inside this site, otherwise `fallback`. */
export function safeNextPath(value: string | null | undefined, fallback = "/"): string {
  if (typeof value !== "string" || value.length === 0 || value.length > MAX_LENGTH) return fallback;
  // Must be a single-slash path: "//evil.test" and "/\evil.test" are read by browsers as another site.
  if (!value.startsWith("/") || value.startsWith("//") || value.startsWith("/\\")) return fallback;
  // Control characters, spaces and backslashes can be used to smuggle a different target past the checks above.
  if (/[\u0000-\u001f \\\u007f]/.test(value)) return fallback;
  let path: string;
  try {
    const url = new URL(value, BASE);
    if (url.origin !== BASE) return fallback;
    path = url.pathname;
  } catch {
    return fallback;
  }
  // Dot segments ("/.//evil.test", "/x/..//evil.test", "/%2e%2e//evil.test") resolve to "//evil.test", which a full
  // page load would read as another site. Check the resolved path too, for that and for the blocked paths ("/./login").
  if (path.startsWith("//")) return fallback;
  return BLOCKED.some((pattern) => pattern.test(value) || pattern.test(path)) ? fallback : value;
}
