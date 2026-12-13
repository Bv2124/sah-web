import { z } from "zod";
import { dayRangeIso } from "./format";
import type { Option } from "@/types/api";

// Building blocks for reading a page's address (?tab=…&q=…). Addresses are typed, bookmarked and edited by people, so
// a value that can't be read is dropped (the page shows its default) instead of failing.

/** One query-string value. Next gives an array when a name is repeated – the first one wins. */
export const firstParam = (value: string | string[] | undefined): string | undefined => (Array.isArray(value) ? value[0] : value);

/** A request's URLSearchParams in the shape pages get as `searchParams`, so route handlers can use the pages' parsers. */
export function searchParamsRecord(params: URLSearchParams): Record<string, string | string[]> {
  const record: Record<string, string | string[]> = {};
  for (const key of new Set(params.keys())) {
    const values = params.getAll(key);
    record[key] = values.length === 1 ? values[0]! : values;
  }
  return record;
}

/** Optional free text, trimmed. Empty means "not given"; longer than `max` is dropped. */
export const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .transform((value) => (value === "" ? undefined : value))
    .optional()
    .catch(undefined);

/** An optional "YYYY-MM-DD" (a day in India) that really exists – "2026-02-31" is dropped. */
export const optionalDay = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine((value) => dayRangeIso(value) !== null)
  .optional()
  .catch(undefined);

/**
 * Keeps a code only if it is in one of the API's lists (GET /api/meta). An old bookmark with a value the API no longer
 * has then shows the whole list rather than an error.
 */
export const knownCode = (value: string | undefined, options: readonly Option[]): string | undefined =>
  value !== undefined && options.some((option) => option.value === value) ? value : undefined;

/** "YYYY-MM-DD" filters → the API's from / to instants (the first and the last moment of those days in India). */
export const dayBounds = (from: string | undefined, to: string | undefined) => ({
  from: from ? dayRangeIso(from)?.start : undefined,
  to: to ? dayRangeIso(to)?.end : undefined,
});
