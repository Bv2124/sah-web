// The share image's maths and words (components/share-image.tsx draws it). Pure, so they are tested without a browser.
import { formatInTimeZone } from "date-fns-tz";
import { z } from "zod";
import { formatCount } from "@/features/reports/numbers";
import { APP_TIMEZONE } from "@/lib/format";
import type { ExportColumnKind, ExportTable } from "@/types/api";

/** The card's width in CSS pixels: room for a dozen columns, still legible when a chat shrinks it to a phone's width. */
export const CARD_WIDTH = 1200;
/** Twice the pixels for sharp text on phones – unless that would pass the canvas limit below. */
export const MAX_PIXEL_RATIO = 2;
/** Safari refuses a canvas over 16,777,216 pixels (4096 × 4096) and draws nothing; stay under it with room to spare. */
export const MAX_CANVAS_PIXELS = 16_000_000;

/** The sharpest pixel ratio, up to 2, at which a card of this size still fits in one canvas. */
export function pixelRatioFor(width: number, height: number): number {
  const area = width * height;
  if (!Number.isFinite(area) || area <= 0) return 1;
  // Rounded down to two decimals, so the canvas can only come out smaller than the limit, never larger.
  return Math.min(MAX_PIXEL_RATIO, Math.floor(Math.sqrt(MAX_CANVAS_PIXELS / area) * 100) / 100);
}

/** Each column's share of the card's width, in percent, from the widths the API gives (each column's document weight). */
export function columnPercents(widths: readonly number[]): number[] {
  // A missing or broken weight gets a plain share rather than a column of nothing (or a division by zero).
  const usable = widths.map((width) => (Number.isFinite(width) && width > 0 ? width : 1));
  const total = usable.reduce((sum, width) => sum + width, 0);
  return usable.map((width) => (width / total) * 100);
}

/** Numbers line up on the right, so amounts and counts can be compared down a column. */
export const isNumeric = (kind: ExportColumnKind): boolean => kind === "money" || kind === "count";

/** "Made 11 Dec 2026, 14:05 (Asia/Kolkata) by Demo Coordinator" – the same words as the PDF's header. */
export function madeLine({ generatedAt, generatedBy, timeZone }: Pick<ExportTable, "generatedAt" | "generatedBy" | "timeZone">): string {
  const by = generatedBy.trim() ? ` by ${generatedBy.trim()}` : "";
  const at = new Date(generatedAt);
  if (Number.isNaN(at.getTime())) return `Made${by}`;
  let zone = timeZone;
  let when: string;
  try {
    when = formatInTimeZone(at, zone, "d MMM yyyy, HH:mm");
  } catch {
    zone = APP_TIMEZONE; // a time zone this browser doesn't know: show the app's own
    when = formatInTimeZone(at, zone, "d MMM yyyy, HH:mm");
  }
  return `Made ${when} (${zone})${by}`;
}

/** The card's footer: "First 50 of 1,234 rows" when the table is cut, otherwise how many rows it holds. */
export function rowsLine({ rows, total }: Pick<ExportTable, "rows" | "total">): string {
  const shown = rows.length;
  if (shown === 0) return "No rows match these filters.";
  if (shown < total) return `First ${formatCount(shown)} of ${formatCount(total)} rows`;
  return `${formatCount(shown)} ${shown === 1 ? "row" : "rows"}`;
}

/** The image is saved under the download's own name: "sah-services-2026-12-11-1405.png". */
export function imageFileName(fileName: string): string {
  // No folders, and none of the characters Windows refuses in a file name.
  const safe = fileName.replace(/[\u0000-\u001f\u007f\\/:*?"<>|]+/g, "-").trim();
  return `${safe || "sah-download"}.png`;
}

const COLUMN_KINDS = ["text", "code", "datetime", "date", "money", "count", "boolean"] as const satisfies readonly ExportColumnKind[];

const tableSchema = z.object({
  title: z.string(),
  fileName: z.string(),
  filters: z.array(z.object({ label: z.string(), value: z.string() })),
  // A kind this portal doesn't know yet (a newer API) is drawn as plain text.
  columns: z.array(z.object({ key: z.string(), label: z.string(), kind: z.enum(COLUMN_KINDS).catch("text"), width: z.number() })),
  rows: z.array(z.array(z.string())),
  total: z.number().int().min(0),
  generatedAt: z.string(),
  generatedBy: z.string(),
  timeZone: z.string(),
});

/** The JSON table as the API sent it, or null when it isn't one (the card is never drawn from half a table). */
export function parseExportTable(json: unknown): ExportTable | null {
  const parsed = tableSchema.safeParse(json);
  return parsed.success ? parsed.data : null;
}
