// The portal's security headers, built from plain values so they can be unit-tested (no Next.js, no process.env here).
// next.config.ts feeds in the build-time settings. Nothing in this file may import app code that needs `@/` aliases:
// next.config.ts loads it before the app is compiled.

/**
 * Whether the Content-Security-Policy is enforced (false) or only reported in the browser's console (true).
 * ONE switch: flip it to `true` to back the policy off to "report only" (nothing is blocked) while debugging a
 * blocked resource, and back to `false` to enforce.
 */
export const CSP_REPORT_ONLY = false;

export interface CspSettings {
  /** NEXT_PUBLIC_SOCKET_URL: the API / live-updates address the browser connects to. */
  socketUrl?: string | undefined;
  /** NEXT_PUBLIC_TILE_URL: a "{z}/{x}/{y}" map-tile template; empty means OpenStreetMap. */
  tileUrl?: string | undefined;
  /** `next dev` needs eval (React's debugging) and websockets for hot reload. */
  isDev?: boolean | undefined;
}

const OSM_TILE_ORIGIN = "https://tile.openstreetmap.org";
const LOCAL_API_ORIGIN = "http://localhost:4000";

/** The origin of an address ("https://api.example.com/x" → "https://api.example.com"), or null when it isn't one. */
function originOf(address: string): string | null {
  try {
    const url = new URL(address);
    return url.protocol === "http:" || url.protocol === "https:" ? url.origin : null;
  } catch {
    return null;
  }
}

/**
 * Where the live connection goes, as `connect-src` sources: the origin itself and its websocket twin
 * (browsers don't all treat "https:" as covering "wss:" for a host source).
 */
export function socketSources(socketUrl: string | undefined, isDev: boolean): string[] {
  const configured = socketUrl?.trim();
  const origin = originOf(configured || (isDev ? LOCAL_API_ORIGIN : ""));
  if (!origin) return [];
  const websocket = origin.replace(/^http/, "ws");
  return [origin, websocket];
}

/**
 * The origin the map tiles load from. A "{s}" subdomain placeholder (https://{s}.tile.example.com/…) becomes a
 * wildcard host. A value that isn't an address falls back to OpenStreetMap, which is what the map itself does only
 * when the value is empty – so a mistyped value shows a broken map, never a wider policy.
 */
export function tileOrigin(tileUrl: string | undefined): string {
  const configured = tileUrl?.trim();
  if (!configured) return OSM_TILE_ORIGIN;
  const wildcarded = configured.replace(/\{s\}/g, "wildcard-subdomain").replace(/\{[a-z]+\}/gi, "x");
  const origin = originOf(wildcarded);
  return origin ? origin.replace("wildcard-subdomain", "*") : OSM_TILE_ORIGIN;
}

/**
 * The Content-Security-Policy, as one header value.
 *
 * Scripts use 'unsafe-inline' rather than a per-request nonce: a nonce needs every page rendered on every request,
 * and Next.js's own guide says Partial Prerendering (`cacheComponents`, which this portal uses) is incompatible with
 * it – the pre-built page shell can't carry a fresh nonce. Next's inline bootstrap scripts therefore need
 * 'unsafe-inline'. The rest of the policy stays strict: only this site (and the API / tile host) can be talked to or
 * loaded from, no plugins, no framing, no base-tag or form-target tricks.
 * Styles keep 'unsafe-inline' too: React's style attributes, Recharts and Leaflet position things with inline styles.
 */
export function buildCsp({ socketUrl, tileUrl, isDev = false }: CspSettings = {}): string {
  const directives: [string, string[]][] = [
    ["default-src", ["'self'"]],
    ["script-src", ["'self'", "'unsafe-inline'", ...(isDev ? ["'unsafe-eval'"] : [])]],
    ["style-src", ["'self'", "'unsafe-inline'"]],
    ["img-src", ["'self'", "data:", "blob:", tileOrigin(tileUrl)]],
    ["font-src", ["'self'", "data:"]],
    ["connect-src", ["'self'", ...socketSources(socketUrl, isDev), ...(isDev ? ["ws://localhost:*", "ws://127.0.0.1:*"] : [])]],
    ["worker-src", ["'self'", "blob:"]],
    ["object-src", ["'none'"]],
    ["base-uri", ["'self'"]],
    ["form-action", ["'self'"]],
    ["frame-ancestors", ["'none'"]],
  ];
  const lines = directives.map(([name, sources]) => `${name} ${sources.join(" ")}`);
  if (!isDev) lines.push("upgrade-insecure-requests");
  return lines.join("; ");
}

export interface HeaderEntry {
  key: string;
  value: string;
}

/** Every header the portal's responses carry. */
export function securityHeaders(settings: CspSettings = {}): HeaderEntry[] {
  return [
    { key: "X-Content-Type-Options", value: "nosniff" },
    { key: "X-Frame-Options", value: "DENY" },
    { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
    { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=()" },
    // Over plain http (local dev) browsers ignore this header, so it is safe to send everywhere.
    { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
    {
      key: CSP_REPORT_ONLY ? "Content-Security-Policy-Report-Only" : "Content-Security-Policy",
      value: buildCsp(settings),
    },
  ];
}
