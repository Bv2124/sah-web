import { z } from "zod";

// The address of the training list: which trainings to show and the page. Unreadable values fall back to the default.
const schema = z.object({
  show: z.enum(["all", "on", "off"]).catch("all"),
  cursor: z.string().max(300).optional().catch(undefined),
});

export type TrainingQuery = z.infer<typeof schema>;

const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);

export function parseTrainingQuery(params: Record<string, string | string[] | undefined>): TrainingQuery {
  return schema.parse({ show: first(params["show"]), cursor: first(params["cursor"]) });
}

/** The API's `isActive` filter for a choice of tab (undefined = everything). */
export const isActiveFor = (show: TrainingQuery["show"]): boolean | undefined => (show === "all" ? undefined : show === "on");

/** The API's filters for the list (GET /api/training/modules), without paging – also what a download takes. */
export const apiFiltersFor = (query: TrainingQuery) => ({ isActive: isActiveFor(query.show) });
