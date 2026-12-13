import { z } from "zod";
import { firstParam, knownCode, optionalText } from "@/lib/query-params";
import type { Meta, RequestStatus } from "@/types/api";

// The address of the requests queue: which tab, which kind of request, and the page. Anything unreadable falls back to
// a default instead of failing – addresses are typed, bookmarked and edited by people.

/** "Waiting" (the default) is the queue staff work through; the other tabs are the history. Labels come from GET /api/meta. */
export const REQUEST_TABS = [
  { key: "waiting", status: "PENDING" },
  { key: "approved", status: "APPROVED" },
  { key: "declined", status: "DECLINED" },
  { key: "all" },
] as const satisfies readonly { key: string; status?: RequestStatus }[];

export type RequestTabKey = (typeof REQUEST_TABS)[number]["key"];
const TAB_KEYS = REQUEST_TABS.map((tab) => tab.key) as [RequestTabKey, ...RequestTabKey[]];

const schema = z.object({
  tab: z.enum(TAB_KEYS).catch("waiting"),
  type: optionalText(20),
  cursor: optionalText(300),
});

export type RequestsQuery = z.infer<typeof schema>;

/** A request type GET /api/meta doesn't list (an old bookmark) is dropped rather than sent, so the page shows the list. */
export function parseRequestsQuery(params: Record<string, string | string[] | undefined>, meta: Pick<Meta, "requestTypes">): RequestsQuery {
  const query = schema.parse({ tab: firstParam(params["tab"]), type: firstParam(params["type"]), cursor: firstParam(params["cursor"]) });
  return { ...query, type: knownCode(query.type, meta.requestTypes) };
}

/** The address parts that describe the list (everything but the page). */
export const listParams = (query: RequestsQuery) => ({ tab: query.tab === "waiting" ? null : query.tab, type: query.type });

/** The API's filters for the list (GET /api/requests), without paging – also what a download takes. */
export function apiFiltersFor(query: RequestsQuery) {
  const tab = REQUEST_TABS.find((candidate) => candidate.key === query.tab)!;
  return { status: "status" in tab ? tab.status : undefined, type: query.type };
}

/** The API's list query (GET /api/requests) for one page. */
export const apiQueryFor = (query: RequestsQuery, limit: number) => ({ ...apiFiltersFor(query), cursor: query.cursor, limit });
