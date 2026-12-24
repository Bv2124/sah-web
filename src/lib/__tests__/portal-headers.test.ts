import { afterEach, describe, expect, it, vi } from "vitest";
import { portalHeaders } from "../portal-headers";

afterEach(() => vi.unstubAllEnvs());

describe("portalHeaders", () => {
  it("sends the address the portal's host added (the last one) with the secret", () => {
    vi.stubEnv("PORTAL_SHARED_SECRET", "shared-value");
    expect(portalHeaders("1.1.1.1, 203.0.113.7")).toEqual({ "X-Portal-Secret": "shared-value", "X-Portal-Client-IP": "203.0.113.7" });
  });
  it("sends nothing without a secret or an address", () => {
    vi.stubEnv("PORTAL_SHARED_SECRET", "");
    expect(portalHeaders("203.0.113.7")).toEqual({});
    vi.stubEnv("PORTAL_SHARED_SECRET", "shared-value");
    expect(portalHeaders(null)).toEqual({});
  });
});
