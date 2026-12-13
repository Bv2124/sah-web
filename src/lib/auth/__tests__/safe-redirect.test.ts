import { describe, expect, it } from "vitest";
import { safeNextPath } from "../safe-redirect";

describe("safeNextPath", () => {
  it.each(["/services", "/services?scope=past&cursor=abc", "/people/ckx123", "/services#top", "/"])("keeps %s", (value) => {
    expect(safeNextPath(value)).toBe(value);
  });

  it.each([
    ["another site", "https://evil.test/x"],
    ["protocol-relative", "//evil.test/x"],
    ["backslash trick", "/\\evil.test"],
    ["backslash inside", "/a\\b"],
    ["javascript url", "javascript:alert(1)"],
    ["no leading slash", "services"],
    ["a space", "/a b"],
    ["a newline", "/a\nb"],
    ["a tab", "/\t/evil.test"],
    ["a null byte", "/a\u0000b"],
    ["delete character", "/a\u007fb"],
    ["the sign-in page", "/login"],
    ["the sign-in page with a query", "/login?next=/x"],
    ["the api", "/api/session/logout"],
    ["too long", `/${"a".repeat(600)}`],
    ["empty", ""],
  ])("refuses %s", (_name, value) => {
    expect(safeNextPath(value)).toBe("/");
  });

  it("refuses missing values", () => {
    expect(safeNextPath(null)).toBe("/");
    expect(safeNextPath(undefined)).toBe("/");
  });

  it("uses the fallback it is given", () => {
    expect(safeNextPath("//evil.test", "/my")).toBe("/my");
    expect(safeNextPath(undefined, "")).toBe("");
  });

  it("does not mistake a path that merely starts with the same letters for a blocked one", () => {
    expect(safeNextPath("/login-help")).toBe("/login-help");
    expect(safeNextPath("/apiary")).toBe("/apiary");
  });
});
