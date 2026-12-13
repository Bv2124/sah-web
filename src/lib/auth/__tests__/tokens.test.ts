import { describe, expect, it } from "vitest";
import { fakeJwt } from "../../../../tests/helpers";
import { isTokenUsable, readTokenExpiry, usableSeconds } from "../tokens";

const NOW = Date.UTC(2026, 11, 8, 10, 0, 0);

describe("readTokenExpiry", () => {
  it("reads the exp claim", () => {
    expect(readTokenExpiry(fakeJwt(900, NOW))).toBe(NOW / 1000 + 900);
  });

  it.each(["", "abc", "a.b", "a.!!!.c", `a.${Buffer.from("[]").toString("base64url")}.c`, `a.${Buffer.from("{}").toString("base64url")}.c`])(
    "gives null for an unreadable token (%s)",
    (token) => {
      expect(readTokenExpiry(token)).toBeNull();
    },
  );

  it("ignores an exp that is not a number", () => {
    const payload = Buffer.from(JSON.stringify({ exp: "soon" })).toString("base64url");
    expect(readTokenExpiry(`a.${payload}.c`)).toBeNull();
  });
});

describe("usableSeconds", () => {
  it("keeps the safety margin", () => {
    expect(usableSeconds(fakeJwt(900, NOW), NOW)).toBe(870);
    expect(usableSeconds(fakeJwt(900, NOW), NOW, 0)).toBe(900);
  });

  it("is 0 once the token has run out, or is within the margin", () => {
    expect(usableSeconds(fakeJwt(-5, NOW), NOW)).toBe(0);
    expect(usableSeconds(fakeJwt(20, NOW), NOW)).toBe(0);
  });

  it("is 0 for an unreadable token", () => {
    expect(usableSeconds("nonsense", NOW)).toBe(0);
  });
});

describe("isTokenUsable", () => {
  it("is true only while time is left", () => {
    expect(isTokenUsable(fakeJwt(900, NOW), NOW)).toBe(true);
    expect(isTokenUsable(fakeJwt(900, NOW), NOW + 900_000)).toBe(false);
  });
});
