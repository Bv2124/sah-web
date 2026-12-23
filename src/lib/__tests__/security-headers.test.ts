import { describe, expect, it } from "vitest";
import { CSP_REPORT_ONLY, buildCsp, securityHeaders, socketSources, tileOrigin } from "../security-headers";

const directive = (policy: string, name: string) =>
  policy
    .split("; ")
    .find((part) => part.startsWith(`${name} `))
    ?.slice(name.length + 1)
    .split(" ");

describe("buildCsp", () => {
  const policy = buildCsp({ socketUrl: "https://api.sah.example/socket", tileUrl: "https://tiles.example.com/{z}/{x}/{y}.png" });

  it("only ever talks to this site and the API (https and its websocket)", () => {
    expect(directive(policy, "connect-src")).toEqual(["'self'", "https://api.sah.example", "wss://api.sah.example"]);
  });

  it("loads pictures from this site, data/blob and the tile host only", () => {
    expect(directive(policy, "img-src")).toEqual(["'self'", "data:", "blob:", "https://tiles.example.com"]);
  });

  it("forbids framing, plugins, other base tags and other form targets", () => {
    expect(directive(policy, "frame-ancestors")).toEqual(["'none'"]);
    expect(directive(policy, "object-src")).toEqual(["'none'"]);
    expect(directive(policy, "base-uri")).toEqual(["'self'"]);
    expect(directive(policy, "form-action")).toEqual(["'self'"]);
    expect(directive(policy, "default-src")).toEqual(["'self'"]);
  });

  it("allows inline styles and scripts (no nonce with cacheComponents) but never eval in production", () => {
    expect(directive(policy, "script-src")).toEqual(["'self'", "'unsafe-inline'"]);
    expect(directive(policy, "style-src")).toContain("'unsafe-inline'");
    expect(policy).toContain("upgrade-insecure-requests");
  });

  it("uses OpenStreetMap's tiles by default and has no live connection without an address in production", () => {
    const bare = buildCsp({});
    expect(directive(bare, "img-src")).toContain("https://tile.openstreetmap.org");
    expect(directive(bare, "connect-src")).toEqual(["'self'"]);
  });

  it("in development allows eval, the local API and hot-reload websockets, and does not force https", () => {
    const dev = buildCsp({ isDev: true });
    expect(directive(dev, "script-src")).toContain("'unsafe-eval'");
    expect(directive(dev, "connect-src")).toEqual(expect.arrayContaining(["http://localhost:4000", "ws://localhost:4000", "ws://localhost:*"]));
    expect(dev).not.toContain("upgrade-insecure-requests");
  });
});

describe("socketSources and tileOrigin", () => {
  it("reduce an address to its origin and ignore what isn't an address", () => {
    expect(socketSources("http://10.0.0.5:4000/path", false)).toEqual(["http://10.0.0.5:4000", "ws://10.0.0.5:4000"]);
    expect(socketSources("not a url", false)).toEqual([]);
    expect(socketSources("javascript:alert(1)", false)).toEqual([]);
    expect(socketSources("  ", false)).toEqual([]);
  });

  it("turns a {s} subdomain template into a wildcard host", () => {
    expect(tileOrigin("https://{s}.tile.example.com/{z}/{x}/{y}.png")).toBe("https://*.tile.example.com");
    expect(tileOrigin("https://tiles.example.com/{z}/{x}/{y}.png?key=abc")).toBe("https://tiles.example.com");
    expect(tileOrigin("   ")).toBe("https://tile.openstreetmap.org");
    expect(tileOrigin("nonsense")).toBe("https://tile.openstreetmap.org");
  });
});

describe("securityHeaders", () => {
  it("sends HSTS and the policy under the name the one switch decides", () => {
    const headers = securityHeaders({});
    expect(headers.find((header) => header.key === "Strict-Transport-Security")?.value).toBe("max-age=63072000; includeSubDomains");
    const csp = headers.find((header) => header.key.startsWith("Content-Security-Policy"));
    expect(csp?.key).toBe(CSP_REPORT_ONLY ? "Content-Security-Policy-Report-Only" : "Content-Security-Policy");
    expect(CSP_REPORT_ONLY).toBe(false); // the policy is enforced
  });
});
