// safeNextPath and dot segments: a path that resolves to "//host" would leave the site on a full page load.
import { describe, expect, it } from "vitest";
import { safeNextPath } from "@/lib/auth/safe-redirect";

describe("safeNextPath with dot segments", () => {
  it.each(["/.//evil.example", "/..//evil.example", "/%2e%2e//evil.example", "/x/..//evil.example", "/%2E//evil.example"])(
    "refuses %s (resolves to //evil.example)",
    (value) => {
      expect(safeNextPath(value, "/fallback")).toBe("/fallback");
    },
  );

  it.each(["/./login", "/x/../api/session/refresh"])("refuses %s (resolves to a blocked path)", (value) => {
    expect(safeNextPath(value, "/fallback")).toBe("/fallback");
  });

  it.each(["/services?status=ASSIGNED", "/people/abc123#training", "/a/./b"])("still accepts %s", (value) => {
    expect(safeNextPath(value, "/fallback")).toBe(value);
  });
});
