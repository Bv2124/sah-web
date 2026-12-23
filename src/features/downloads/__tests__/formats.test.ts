import { describe, expect, it } from "vitest";
import { JSON_MAX_ROWS, parseFileQuery } from "../file-query";
import { DOWNLOAD_FORMATS, IMAGE_ROWS, isDrawn } from "../formats";

const params = (values: Record<string, string>) => new URLSearchParams(values);

describe("the Download menu's formats", () => {
  it("offers five, in menu order, each with a short line on what it is good for", () => {
    expect(DOWNLOAD_FORMATS.map((format) => [format.key, format.label, format.hint])).toEqual([
      ["csv", "CSV", "Up to 2,50,000 rows – opens in Excel or Google Sheets"],
      ["xlsx", "Excel", "Up to 2,50,000 rows – dates and amounts ready to sort"],
      ["pdf", "PDF", "Up to 1,000 rows – ready to share or print"],
      ["docx", "Word", "Up to 1,000 rows – add notes before sharing"],
      ["png", "Image (PNG)", "First 50 rows – for sharing in chat"],
    ]);
  });

  it("says what is happening on the button, and what is ready in the toast", () => {
    expect(DOWNLOAD_FORMATS.map((format) => [format.working, format.ready])).toEqual([
      ["Preparing CSV…", "Your CSV file is ready"],
      ["Preparing Excel…", "Your Excel file is ready"],
      ["Preparing PDF…", "Your PDF is ready"],
      ["Preparing Word…", "Your Word file is ready"],
      ["Preparing image…", "Your image is ready"],
    ]);
  });

  it("asks the API for each file by its own format; the image is the JSON table's first rows", () => {
    expect(DOWNLOAD_FORMATS.map((format) => format.query)).toEqual([
      { format: "csv" },
      { format: "xlsx" },
      { format: "pdf" },
      { format: "docx" },
      { format: "json", purpose: "image", limit: IMAGE_ROWS },
    ]);
    expect(IMAGE_ROWS).toBeLessThanOrEqual(JSON_MAX_ROWS);
    expect(DOWNLOAD_FORMATS.filter(isDrawn).map((format) => format.key)).toEqual(["png"]);
  });

  it("only ever asks for what the download route accepts", () => {
    for (const format of DOWNLOAD_FORMATS) {
      const asked = params(Object.fromEntries(Object.entries(format.query).map(([key, value]) => [key, String(value)])));
      expect(parseFileQuery(asked), format.key).toEqual({ ok: true, query: format.query });
    }
  });

  it("has an icon for every format and no key twice (keys are the saved files' extensions)", () => {
    expect(DOWNLOAD_FORMATS.every((format) => format.icon !== undefined)).toBe(true);
    expect(new Set(DOWNLOAD_FORMATS.map((format) => format.key)).size).toBe(DOWNLOAD_FORMATS.length);
  });
});

describe("parseFileQuery", () => {
  it("makes a CSV when the address names no format, as the API does", () => {
    expect(parseFileQuery(params({}))).toEqual({ ok: true, query: { format: "csv" } });
  });

  it("takes the four files as they are, ignoring the image's own settings", () => {
    for (const format of ["csv", "xlsx", "pdf", "docx"]) {
      expect(parseFileQuery(params({ format, purpose: "image", limit: "abc" }))).toEqual({ ok: true, query: { format } });
    }
  });

  it("refuses a format it doesn't know, in words", () => {
    expect(parseFileQuery(params({ format: "zip" }))).toEqual({ ok: false, fields: { format: "Choose CSV, Excel, PDF, Word or JSON." } });
    expect(parseFileQuery(params({ format: "" }))).toMatchObject({ ok: false });
  });

  it("gives the JSON table only for making an image, with up to 100 rows", () => {
    expect(parseFileQuery(params({ format: "json", purpose: "image", limit: "50" }))).toEqual({
      ok: true,
      query: { format: "json", purpose: "image", limit: 50 },
    });
    expect(parseFileQuery(params({ format: "json", purpose: "image" }))).toEqual({ ok: true, query: { format: "json", purpose: "image" } });
    expect(parseFileQuery(params({ format: "json" }))).toEqual({ ok: false, fields: { purpose: "The JSON table is only for making an image." } });
    expect(parseFileQuery(params({ format: "json", purpose: "report" }))).toMatchObject({ ok: false, fields: { purpose: expect.any(String) } });
    for (const limit of ["0", "101", "12.5", "abc", ""]) {
      expect(parseFileQuery(params({ format: "json", purpose: "image", limit })), limit).toEqual({
        ok: false,
        fields: { limit: "Choose between 1 and 100 rows." },
      });
    }
  });
});
