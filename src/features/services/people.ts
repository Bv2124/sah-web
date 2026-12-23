// What the technician/trainee pickers get back from their server actions. Plain types and one tiny helper (no React,
// no Next.js), so the actions, the components and the tests all share them.
import type { Role } from "@/types/api";

/** A technician or trainee, as the filter and bulk pickers show them. */
export interface PersonOption {
  id: string;
  name: string;
  role: Extract<Role, "TECHNICIAN" | "TRAINEE">;
  isActive: boolean;
}

/** A search result: the first people who match, and whether there were more (then the screen says "search to narrow"). */
export interface PeopleResult<T> {
  people: T[];
  truncated: boolean;
}

/** How many matches a typeahead shows per role, and how many the bulk-assign list asks for. */
export const TYPEAHEAD_LIMIT = 8;
export const PEOPLE_LIST_LIMIT = 100;
