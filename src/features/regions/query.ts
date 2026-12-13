import { z } from "zod";
import { firstParam, optionalText } from "@/lib/query-params";

// The address of the regions list on the Settings page: which regions to show, the search and the page. Anything
// unreadable falls back to the default instead of failing.

export const REGION_SHOWS = [
  { key: "all", label: "Switched on and off" },
  { key: "on", label: "Switched on only" },
  { key: "off", label: "Switched off only" },
] as const;

const schema = z.object({
  show: z.enum(["all", "on", "off"]).catch("all"),
  q: optionalText(60),
  cursor: z.string().max(300).optional().catch(undefined),
});

export type RegionsQuery = z.infer<typeof schema>;

export function parseRegionsQuery(params: Record<string, string | string[] | undefined>): RegionsQuery {
  return schema.parse({ show: firstParam(params["show"]), q: firstParam(params["q"]), cursor: firstParam(params["cursor"]) });
}

/** Is a filter on? (The empty list then says "No region matches" rather than "No regions yet".) */
export const isFiltered = (query: RegionsQuery) => query.show !== "all" || query.q !== undefined;

/** The API's filters for the list (GET /api/regions), without paging – also what a download takes. */
export const apiFiltersFor = (query: RegionsQuery) => ({
  isActive: query.show === "all" ? undefined : query.show === "on",
  q: query.q,
});

/** The API's list query for a page of the list. */
export const apiQueryFor = (query: RegionsQuery, limit: number) => ({ ...apiFiltersFor(query), cursor: query.cursor, limit });

/** The address's own values for links (paging, Clear), without the defaults. */
export const linkParams = (query: RegionsQuery) => ({ show: query.show === "all" ? null : query.show, q: query.q });
