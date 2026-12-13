import { describe, expect, it } from "vitest";
import { dayBounds, firstParam, knownCode, optionalDay, optionalText } from "../query-params";

describe("reading a page's address", () => {
  it("takes the first of repeated values", () => {
    expect(firstParam(["a", "b"])).toBe("a");
    expect(firstParam("a")).toBe("a");
    expect(firstParam(undefined)).toBeUndefined();
  });

  it("treats empty text as not given and drops text that is too long", () => {
    const text = optionalText(5);
    expect(text.parse("  hi ")).toBe("hi");
    expect(text.parse("   ")).toBeUndefined();
    expect(text.parse("toolong")).toBeUndefined();
    expect(text.parse(42)).toBeUndefined();
  });

  it("keeps only real days", () => {
    expect(optionalDay.parse("2026-12-10")).toBe("2026-12-10");
    expect(optionalDay.parse("2026-02-30")).toBeUndefined();
    expect(optionalDay.parse("10/12/2026")).toBeUndefined();
  });

  it("keeps a code only if GET /api/meta lists it", () => {
    const options = [{ value: "PAID", label: "Paid" }];
    expect(knownCode("PAID", options)).toBe("PAID");
    expect(knownCode("LOST", options)).toBeUndefined();
    expect(knownCode(undefined, options)).toBeUndefined();
  });

  it("turns days into the first and last moments of those days in India", () => {
    expect(dayBounds("2026-12-10", "2026-12-12")).toEqual({ from: "2026-12-09T18:30:00.000Z", to: "2026-12-12T18:29:59.999Z" });
    expect(dayBounds(undefined, undefined)).toEqual({ from: undefined, to: undefined });
  });
});
