import { describe, expect, it } from "vitest";
import { parseMyServicesQuery } from "../query";

describe("parseMyServicesQuery", () => {
  it("defaults to upcoming with no cursor", () => {
    expect(parseMyServicesQuery({})).toEqual({ scope: "upcoming", cursor: undefined });
  });

  it("reads the scope and cursor", () => {
    expect(parseMyServicesQuery({ scope: "past", cursor: "abc" })).toEqual({ scope: "past", cursor: "abc" });
  });

  it("falls back instead of failing on a bad address", () => {
    expect(parseMyServicesQuery({ scope: "bogus", cursor: "x".repeat(400) })).toEqual({ scope: "upcoming", cursor: undefined });
  });

  it("takes the first value when a parameter is repeated", () => {
    expect(parseMyServicesQuery({ scope: ["past", "upcoming"] }).scope).toBe("past");
  });
});
