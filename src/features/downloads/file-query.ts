// What a download address asks for besides the list's own filters: the kind of file and – for the JSON table the
// portal draws its image from – why and how many rows. The API checks these again; checking here keeps a mistyped
// address from costing it a call, and answers in the API's own error shape.
import { z } from "zod";
import type { ExportFormat } from "@/types/api";

export const EXPORT_FORMATS = ["csv", "xlsx", "pdf", "docx", "json"] as const satisfies readonly ExportFormat[];

/** The most rows the JSON table holds (the API's JSON_MAX_ROWS). */
export const JSON_MAX_ROWS = 100;

/**
 * The file part of a download. The JSON table is only for the share image (the activity log then says "made an image");
 * without a `limit` the API sends its default number of rows.
 */
export type FileQuery = { format: Exclude<ExportFormat, "json"> } | { format: "json"; purpose: "image"; limit?: number };

export type FileQueryCheck = { ok: true; query: FileQuery } | { ok: false; fields: Record<string, string> };

const formatSchema = z.enum(EXPORT_FORMATS).default("csv");
const limitSchema = z.coerce.number().int().min(1).max(JSON_MAX_ROWS).optional();

/** Reads `format`, `purpose` and `limit` from a download address. Everything else in it belongs to the list. */
export function parseFileQuery(params: URLSearchParams): FileQueryCheck {
  const format = formatSchema.safeParse(params.get("format") ?? undefined);
  if (!format.success) return { ok: false, fields: { format: "Choose CSV, Excel, PDF, Word or JSON." } };
  if (format.data !== "json") return { ok: true, query: { format: format.data } };

  if (params.get("purpose") !== "image") return { ok: false, fields: { purpose: "The JSON table is only for making an image." } };
  const limit = limitSchema.safeParse(params.get("limit") ?? undefined);
  if (!limit.success) return { ok: false, fields: { limit: `Choose between 1 and ${JSON_MAX_ROWS} rows.` } };
  return { ok: true, query: { format: "json", purpose: "image", ...(limit.data === undefined ? {} : { limit: limit.data }) } };
}
