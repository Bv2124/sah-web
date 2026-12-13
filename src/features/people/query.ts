import { z } from "zod";
import type { Role } from "@/types/api";

// The address of the people list: which tab, the search, filters and the page. Anything unreadable falls back to a
// default instead of failing – addresses are typed and edited by people.

export const PEOPLE_TABS = [
  { key: "technicians", label: "Technicians", role: "TECHNICIAN" },
  { key: "trainees", label: "Trainees", role: "TRAINEE" },
  { key: "clients", label: "Clients", role: "CLIENT" },
  { key: "coordinators", label: "Coordinators", role: "COORDINATOR" },
] as const satisfies readonly { key: string; label: string; role: Role }[];

export type PeopleTabKey = (typeof PEOPLE_TABS)[number]["key"];

/** Coordinators look after the field, so only an administrator sees the Coordinators tab. */
export const tabsFor = (viewer: Role) => PEOPLE_TABS.filter((tab) => tab.key !== "coordinators" || viewer === "ADMIN");

const schema = z.object({
  tab: z.enum(["technicians", "trainees", "clients", "coordinators"]).catch("technicians"),
  q: z
    .string()
    .trim()
    .max(80)
    .transform((value) => (value === "" ? undefined : value))
    .optional()
    .catch(undefined),
  region: z.string().max(64).optional().catch(undefined),
  status: z.enum(["all", "active", "off"]).catch("all"),
  cursor: z.string().max(300).optional().catch(undefined),
});

export type PeopleQuery = z.infer<typeof schema>;

const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);

export function parsePeopleQuery(params: Record<string, string | string[] | undefined>, viewer: Role): PeopleQuery {
  const parsed = schema.parse({
    tab: first(params["tab"]),
    q: first(params["q"]),
    region: first(params["region"]),
    status: first(params["status"]),
    cursor: first(params["cursor"]),
  });
  // A coordinator who types ?tab=coordinators gets the default tab, not an empty or refused list.
  const allowed = tabsFor(viewer).some((tab) => tab.key === parsed.tab);
  return allowed ? parsed : { ...parsed, tab: "technicians" };
}

/** The API's filters for the list (GET /api/users), without paging – also what a download takes. */
export function apiFiltersFor(query: PeopleQuery) {
  const tab = PEOPLE_TABS.find((candidate) => candidate.key === query.tab)!;
  return {
    role: tab.role,
    q: query.q,
    regionId: query.region,
    isActive: query.status === "all" ? undefined : query.status === "active",
  };
}

/** The API's list query for a page of the list. */
export const apiQueryFor = (query: PeopleQuery, limit: number) => ({ ...apiFiltersFor(query), cursor: query.cursor, limit });
