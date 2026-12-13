import { z } from "zod";
import { dayBounds, firstParam, knownCode, optionalDay, optionalText } from "@/lib/query-params";
import { withParams } from "@/lib/url";
import type { AuditItem, Meta } from "@/types/api";

// The address of the activity log. The names match GET /api/audit's filters, so links from other pages read plainly:
// /activity?actorId=… (what one person did), /activity?entityType=Service&entityId=… (one service's history).
// Kinds and areas are kept only if GET /api/meta lists them, so an old bookmark never errors.

const schema = z.object({
  action: optionalText(64),
  entityType: optionalText(64),
  entityId: optionalText(64),
  actorId: optionalText(64),
  /** "YYYY-MM-DD" in India: activity on or after this day … */
  from: optionalDay,
  /** … and on or before this one. */
  to: optionalDay,
  cursor: optionalText(300),
});

export type ActivityQuery = z.infer<typeof schema>;

export function parseActivityQuery(
  params: Record<string, string | string[] | undefined>,
  meta: Pick<Meta, "auditActions" | "auditEntityTypes">,
): ActivityQuery {
  const query = schema.parse({
    action: firstParam(params["action"]),
    entityType: firstParam(params["entityType"]),
    entityId: firstParam(params["entityId"]),
    actorId: firstParam(params["actorId"]),
    from: firstParam(params["from"]),
    to: firstParam(params["to"]),
    cursor: firstParam(params["cursor"]),
  });
  return {
    ...query,
    action: knownCode(query.action, meta.auditActions),
    entityType: knownCode(query.entityType, meta.auditEntityTypes),
  };
}

export const isFiltered = (query: ActivityQuery): boolean =>
  Boolean(query.action || query.entityType || query.entityId || query.actorId || query.from || query.to);

/** The address parts that describe the list (everything but the page). */
export const listParams = (query: ActivityQuery) => ({
  action: query.action,
  entityType: query.entityType,
  entityId: query.entityId,
  actorId: query.actorId,
  from: query.from,
  to: query.to,
});

/** The API's filters (GET /api/audit), without paging – also what a download takes. */
export const apiFiltersFor = (query: ActivityQuery) => ({
  action: query.action,
  entityType: query.entityType,
  entityId: query.entityId,
  actorId: query.actorId,
  ...dayBounds(query.from, query.to),
});

/** The API's query (GET /api/audit) for one page. */
export const apiQueryFor = (query: ActivityQuery, limit: number) => ({ ...apiFiltersFor(query), cursor: query.cursor, limit });

/** A filter set by following a link (one person, one record), which the form has no box for – shown with a way to drop it. */
export interface LinkedFilter {
  text: string;
  clearLabel: string;
  clearHref: string;
}

/**
 * Says which person or record the list is narrowed to, by name where the rows give one ("Only what Demo Coordinator
 * did", "Only SAH-000012"), so nobody is left wondering why the list is short.
 */
export function linkedFilters(query: ActivityQuery, items: readonly AuditItem[]): LinkedFilter[] {
  const filters: LinkedFilter[] = [];
  if (query.actorId) {
    const name = items.find((item) => item.actor?.id === query.actorId)?.actor?.name;
    filters.push({
      text: name ? `Only what ${name} did` : "Only what one person did",
      clearLabel: "Show everyone's",
      clearHref: withParams("/activity", { ...listParams(query), actorId: null }),
    });
  }
  if (query.entityId) {
    const code = items.find((item) => item.service?.id === query.entityId)?.service?.code;
    filters.push({
      text: code ? `Only ${code}` : "Only one record",
      clearLabel: "Show all",
      clearHref: withParams("/activity", { ...listParams(query), entityId: null }),
    });
  }
  return filters;
}
