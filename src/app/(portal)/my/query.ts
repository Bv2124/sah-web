import { z } from "zod";

// What the address of "My services" may carry. Anything unreadable falls back to the default instead of erroring,
// because the address is typed or edited by people.
const schema = z.object({
  scope: z.enum(["upcoming", "past"]).catch("upcoming"),
  cursor: z.string().max(300).optional().catch(undefined),
});

export type MyServicesQuery = z.infer<typeof schema>;

const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);

export function parseMyServicesQuery(params: Record<string, string | string[] | undefined>): MyServicesQuery {
  return schema.parse({ scope: first(params["scope"]), cursor: first(params["cursor"]) });
}
