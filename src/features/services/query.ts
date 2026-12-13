import { z } from "zod";
import { dayBounds, firstParam, optionalDay, optionalText } from "@/lib/query-params";
import type { ServiceStatus } from "@/types/api";

// The address of the services table: which tab, the search, the filters and the page. Anything unreadable falls back to
// a default instead of failing – addresses are typed, bookmarked and edited by people.

/**
 * The status tabs. "Upcoming" (the default) and the open statuses run soonest first; finished ones newest first.
 * A tab with a `status` takes its label from GET /api/meta, so the words match the rest of S@H.
 */
export const SERVICE_TABS = [
  { key: "upcoming", label: "Upcoming", scope: "upcoming" },
  { key: "unassigned", status: "UNASSIGNED", scope: "upcoming" },
  { key: "assigned", status: "ASSIGNED", scope: "upcoming" },
  { key: "in-progress", status: "IN_PROGRESS", scope: "upcoming" },
  { key: "on-hold", status: "ON_HOLD", scope: "upcoming" },
  { key: "completed", status: "COMPLETED", scope: "past" },
  { key: "cancelled", status: "CANCELLED", scope: "past" },
  { key: "all", label: "All" },
] as const satisfies readonly { key: string; label?: string; status?: ServiceStatus; scope?: "upcoming" | "past" }[];

export type ServiceTabKey = (typeof SERVICE_TABS)[number]["key"];
const TAB_KEYS = SERVICE_TABS.map((tab) => tab.key) as [ServiceTabKey, ...ServiceTabKey[]];

const schema = z.object({
  tab: z.enum(TAB_KEYS).catch("upcoming"),
  /** A service code ("SAH-000012", "12") or part of the client's name. */
  q: optionalText(80),
  region: optionalText(64),
  /** The primary or a co-technician. */
  technician: optionalText(64),
  sample: z.enum(["all", "sample", "regular"]).catch("all"),
  /** "YYYY-MM-DD" in India: services starting on or after this day … */
  from: optionalDay,
  /** … and on or before this one. */
  to: optionalDay,
  cursor: optionalText(300),
});

export type ServicesQuery = z.infer<typeof schema>;

export function parseServicesQuery(params: Record<string, string | string[] | undefined>): ServicesQuery {
  return schema.parse({
    tab: firstParam(params["tab"]),
    q: firstParam(params["q"]),
    region: firstParam(params["region"]),
    technician: firstParam(params["technician"]),
    sample: firstParam(params["sample"]),
    from: firstParam(params["from"]),
    to: firstParam(params["to"]),
    cursor: firstParam(params["cursor"]),
  });
}

/** Whether anything narrows the list beyond the tab (for the empty state and the "Clear" button). */
export const isFiltered = (query: ServicesQuery): boolean =>
  Boolean(query.q || query.region || query.technician || query.from || query.to || query.sample !== "all");

/** The address parts that describe the list (everything but the page), for links that keep the filters. */
export function listParams(query: ServicesQuery) {
  return {
    tab: query.tab === "upcoming" ? null : query.tab,
    q: query.q,
    region: query.region,
    technician: query.technician,
    sample: query.sample === "all" ? null : query.sample,
    from: query.from,
    to: query.to,
  };
}

/** The API's filters for the list (GET /api/services), without paging – also what the CSV export takes. */
export function apiFiltersFor(query: ServicesQuery) {
  const tab = SERVICE_TABS.find((candidate) => candidate.key === query.tab)!;
  return {
    scope: "scope" in tab ? tab.scope : undefined,
    status: "status" in tab ? tab.status : undefined,
    q: query.q,
    regionId: query.region,
    technicianId: query.technician,
    isSample: query.sample === "all" ? undefined : query.sample === "sample",
    ...dayBounds(query.from, query.to),
  };
}

/** The API's list query for one page of the table. */
export const apiQueryFor = (query: ServicesQuery, limit: number) => ({ ...apiFiltersFor(query), cursor: query.cursor, limit });
