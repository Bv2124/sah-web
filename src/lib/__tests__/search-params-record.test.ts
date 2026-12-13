import { describe, expect, it } from "vitest";
import { firstParam, searchParamsRecord } from "../query-params";

describe("searchParamsRecord", () => {
  it("gives a route handler the same shape a page gets as searchParams", () => {
    const record = searchParamsRecord(new URLSearchParams("tab=completed&q=Demo+Client&from=2026-12-01&q=second&empty="));
    expect(record).toEqual({ tab: "completed", q: ["Demo Client", "second"], from: "2026-12-01", empty: "" });
    expect(firstParam(record["q"])).toBe("Demo Client");
  });

  it("gives an empty record for no parameters", () => {
    expect(searchParamsRecord(new URLSearchParams())).toEqual({});
  });
});
