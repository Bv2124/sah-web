type ParamValue = string | number | null | undefined;

/**
 * "/services" + { scope: "past", cursor: "abc" } → "/services?scope=past&cursor=abc". Empty values are left out.
 * Filters and paging live in the address (web/CLAUDE.md), so every table builds its links through here.
 */
export function withParams(path: string, params: Record<string, ParamValue>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === null || value === undefined || value === "") continue;
    search.set(key, String(value));
  }
  const query = search.toString();
  return query ? `${path}?${query}` : path;
}
