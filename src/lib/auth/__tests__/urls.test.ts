import { describe, expect, it } from "vitest";
import { loginNotice } from "../notices";
import { loginUrl, refreshUrl } from "../urls";

describe("loginUrl", () => {
  it("is plain /login with nothing to remember", () => {
    expect(loginUrl()).toBe("/login");
    expect(loginUrl({ next: "/" })).toBe("/login");
  });

  it("remembers where to return to", () => {
    expect(loginUrl({ next: "/services?scope=past" })).toBe("/login?next=%2Fservices%3Fscope%3Dpast");
  });

  it("adds the reason", () => {
    expect(loginUrl({ next: "/people", reason: "expired" })).toBe("/login?next=%2Fpeople&reason=expired");
    expect(loginUrl({ reason: "unavailable" })).toBe("/login?reason=unavailable");
  });

  it("never remembers an unsafe address", () => {
    expect(loginUrl({ next: "//evil.test" })).toBe("/login");
    expect(loginUrl({ next: "https://evil.test" })).toBe("/login");
  });
});

describe("refreshUrl", () => {
  it("passes the page along, encoded", () => {
    expect(refreshUrl("/services?scope=past")).toBe("/api/session/refresh?next=%2Fservices%3Fscope%3Dpast");
  });

  it("falls back to the home page for an unsafe or missing address", () => {
    expect(refreshUrl("//evil.test")).toBe("/api/session/refresh?next=%2F");
    expect(refreshUrl(null)).toBe("/api/session/refresh?next=%2F");
  });
});

describe("loginNotice", () => {
  it("explains why the person is on the sign-in page", () => {
    expect(loginNotice("expired")).toMatch(/session has ended/i);
    expect(loginNotice("unavailable")).toMatch(/can't reach/i);
  });

  it("says nothing for anything else", () => {
    expect(loginNotice(undefined)).toBeNull();
    expect(loginNotice("<script>")).toBeNull();
  });
});
