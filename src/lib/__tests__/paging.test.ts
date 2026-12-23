import { describe, expect, it, vi } from "vitest";
import { cappedNote, collectPages, isCapped } from "../paging";

describe("isCapped", () => {
  it("reads both the paged and the 'truncated' shapes, and treats missing fields as not capped", () => {
    expect(isCapped({ nextCursor: "abc" })).toBe(true);
    expect(isCapped({ truncated: true })).toBe(true);
    expect(isCapped({ nextCursor: null, truncated: false })).toBe(false);
    expect(isCapped({ nextCursor: "" })).toBe(false);
    expect(isCapped({})).toBe(false);
  });
});

describe("cappedNote", () => {
  it("says how many are shown and what to do", () => {
    expect(cappedNote(100, "technicians")).toBe("Showing the first 100 technicians – search to narrow.");
  });
});

describe("collectPages", () => {
  it("follows the cursor to the end", async () => {
    const getPage = vi
      .fn<(cursor: string | undefined) => Promise<{ items: number[]; nextCursor: string | null }>>()
      .mockResolvedValueOnce({ items: [1, 2], nextCursor: "c1" })
      .mockResolvedValueOnce({ items: [3], nextCursor: null });
    expect(await collectPages(getPage)).toEqual({ items: [1, 2, 3], truncated: false });
    expect(getPage.mock.calls.map(([cursor]) => cursor)).toEqual([undefined, "c1"]);
  });

  it("stops after maxPages and says it left some", async () => {
    let page = 0;
    const getPage = vi.fn(async () => ({ items: [1], nextCursor: `cursor-${(page += 1)}` }));
    expect(await collectPages(getPage, { maxPages: 3 })).toEqual({ items: [1, 1, 1], truncated: true });
    expect(getPage).toHaveBeenCalledTimes(3);
  });

  it("never loops on a cursor that doesn't move", async () => {
    const getPage = vi.fn(async () => ({ items: [1], nextCursor: "same" }));
    expect(await collectPages(getPage)).toEqual({ items: [1, 1], truncated: false });
    expect(getPage).toHaveBeenCalledTimes(2);
  });
});
