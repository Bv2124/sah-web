import { describe, expect, it } from "vitest";
import type { ExportTable } from "@/types/api";
import {
  CARD_WIDTH,
  MAX_CANVAS_PIXELS,
  MAX_PIXEL_RATIO,
  columnPercents,
  imageFileName,
  isNumeric,
  madeLine,
  parseExportTable,
  pixelRatioFor,
  rowsLine,
} from "../image";

const TABLE: ExportTable = {
  title: "Services",
  fileName: "sah-services-2026-12-11-1405",
  filters: [{ label: "Status", value: "Completed" }],
  columns: [
    { key: "code", label: "Service", kind: "code", width: 2 },
    { key: "client", label: "Client", kind: "text", width: 3 },
  ],
  rows: [["SAH-000123", "राधा शर्मा"]],
  total: 1,
  generatedAt: "2026-12-11T08:35:00.000Z",
  generatedBy: "Demo Coordinator",
  timeZone: "Asia/Kolkata",
};

describe("pixelRatioFor", () => {
  it("draws at twice the pixels when the card is small enough", () => {
    expect(pixelRatioFor(CARD_WIDTH, 2000)).toBe(MAX_PIXEL_RATIO);
  });

  it("lowers the ratio for a tall card so the canvas stays under Safari's limit", () => {
    for (const height of [4000, 9000, 20000, 60000]) {
      const ratio = pixelRatioFor(CARD_WIDTH, height);
      expect(ratio, String(height)).toBeLessThan(MAX_PIXEL_RATIO);
      expect(CARD_WIDTH * ratio * height * ratio, String(height)).toBeLessThanOrEqual(MAX_CANVAS_PIXELS);
    }
    expect(MAX_CANVAS_PIXELS).toBeLessThan(4096 * 4096);
  });

  it("falls back to 1 for a card with no size", () => {
    expect(pixelRatioFor(0, 500)).toBe(1);
    expect(pixelRatioFor(CARD_WIDTH, Number.NaN)).toBe(1);
  });
});

describe("columnPercents", () => {
  it("shares the card's width by the API's column weights", () => {
    expect(columnPercents([1, 3])).toEqual([25, 75]);
    const shares = columnPercents([2, 3, 5, 1.5]);
    expect(shares.reduce((sum, share) => sum + share, 0)).toBeCloseTo(100);
  });

  it("gives a broken weight a plain share instead of nothing", () => {
    expect(columnPercents([0, -2, Number.NaN, 1])).toEqual([25, 25, 25, 25]);
    expect(columnPercents([])).toEqual([]);
  });
});

describe("the card's words", () => {
  it("says when it was made, in the table's time zone, and by whom", () => {
    expect(madeLine(TABLE)).toBe("Made 11 Dec 2026, 14:05 (Asia/Kolkata) by Demo Coordinator");
    expect(madeLine({ ...TABLE, timeZone: "Not/AZone" })).toBe("Made 11 Dec 2026, 14:05 (Asia/Kolkata) by Demo Coordinator");
    expect(madeLine({ ...TABLE, generatedAt: "later", generatedBy: " " })).toBe("Made");
  });

  it("says how many rows it shows, and when it is cut", () => {
    expect(rowsLine({ rows: Array.from({ length: 50 }, () => []), total: 1234 })).toBe("First 50 of 1,234 rows");
    expect(rowsLine({ rows: [[]], total: 1 })).toBe("1 row");
    expect(rowsLine({ rows: [], total: 0 })).toBe("No rows match these filters.");
  });

  it("lines numbers up on the right", () => {
    expect(isNumeric("money")).toBe(true);
    expect(isNumeric("count")).toBe(true);
    expect(isNumeric("text")).toBe(false);
  });

  it("saves under the download's own name, safely", () => {
    expect(imageFileName(TABLE.fileName)).toBe("sah-services-2026-12-11-1405.png");
    expect(imageFileName('a/b:c*"d')).toBe("a-b-c-d.png");
    expect(imageFileName("  ")).toBe("sah-download.png");
  });
});

describe("parseExportTable", () => {
  it("takes the API's JSON table as it is", () => {
    expect(parseExportTable(TABLE)).toEqual(TABLE);
  });

  it("draws a column kind it doesn't know as text", () => {
    const newer = { ...TABLE, columns: [{ key: "x", label: "X", kind: "percent", width: 1 }] };
    expect(parseExportTable(newer)?.columns[0]?.kind).toBe("text");
  });

  it("refuses half a table", () => {
    expect(parseExportTable({ ...TABLE, rows: undefined })).toBeNull();
    expect(parseExportTable(null)).toBeNull();
    expect(parseExportTable({ error: { code: "FORBIDDEN" } })).toBeNull();
  });
});
