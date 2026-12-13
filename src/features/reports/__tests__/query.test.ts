import { describe, expect, it } from "vitest";
import { parseDashboardQuery, periodWords, presetHref } from "../query";

// Thursday 10 December 2026.
const TODAY = "2026-12-10";
const parse = (params: Record<string, string | string[] | undefined>) => parseDashboardQuery(params, TODAY);

describe("parseDashboardQuery", () => {
  it("shows today when the address says nothing", () => {
    expect(parse({})).toEqual({ range: { from: TODAY, to: TODAY }, preset: "today", shortened: false });
  });

  it("reads a preset, and falls back to today for one it doesn't know", () => {
    expect(parse({ range: "week" })).toMatchObject({ range: { from: "2026-12-07", to: "2026-12-13" }, preset: "week" });
    expect(parse({ range: "month" })).toMatchObject({ range: { from: "2026-12-01", to: "2026-12-31" }, preset: "month" });
    expect(parse({ range: "year" })).toMatchObject({ range: { from: TODAY, to: TODAY }, preset: "today" });
  });

  it("reads chosen dates, and still names the preset they amount to", () => {
    expect(parse({ from: "2026-11-01", to: "2026-11-30" })).toEqual({
      range: { from: "2026-11-01", to: "2026-11-30" },
      preset: null,
      shortened: false,
    });
    expect(parse({ from: "2026-12-07", to: "2026-12-13" }).preset).toBe("week");
  });

  it("lets chosen dates win over a preset", () => {
    expect(parse({ range: "month", from: "2026-11-01", to: "2026-11-02" }).range).toEqual({ from: "2026-11-01", to: "2026-11-02" });
  });

  it("treats one date alone as that single day", () => {
    expect(parse({ from: "2026-12-09" }).range).toEqual({ from: "2026-12-09", to: "2026-12-09" });
    expect(parse({ to: "2026-12-09" }).range).toEqual({ from: "2026-12-09", to: "2026-12-09" });
  });

  it("puts dates typed the wrong way round in order", () => {
    expect(parse({ from: "2026-12-13", to: "2026-12-07" })).toMatchObject({ range: { from: "2026-12-07", to: "2026-12-13" }, preset: "week" });
  });

  it("cuts a range longer than the API allows, and says so", () => {
    expect(parse({ from: "2025-01-01", to: "2026-12-31" })).toEqual({
      range: { from: "2025-01-01", to: "2026-01-01" },
      preset: null,
      shortened: true,
    });
    expect(parse({ from: "2028-01-01", to: "2028-12-31" }).shortened).toBe(false); // 366 days in a leap year is allowed
  });

  it("drops a date that doesn't exist, and takes the first of repeated values", () => {
    expect(parse({ from: "2026-02-31", to: "nonsense" }).range).toEqual({ from: TODAY, to: TODAY });
    expect(parse({ from: ["2026-12-01", "2026-01-01"], to: "2026-12-02" }).range).toEqual({ from: "2026-12-01", to: "2026-12-02" });
  });
});

describe("periodWords", () => {
  it("finishes the card labels in words", () => {
    expect(periodWords(parse({}))).toBe("today");
    expect(periodWords(parse({ range: "week" }))).toBe("this week");
    expect(periodWords(parse({ range: "month" }))).toBe("this month");
    expect(periodWords(parse({ from: "2026-12-09" }))).toBe("on Wed 9 Dec");
    expect(periodWords(parse({ from: "2026-11-01", to: "2026-11-30" }))).toBe("in this period");
  });
});

describe("presetHref", () => {
  it("needs no parameter for today", () => {
    expect(presetHref("today")).toBe("/dashboard");
    expect(presetHref("week")).toBe("/dashboard?range=week");
  });
});
