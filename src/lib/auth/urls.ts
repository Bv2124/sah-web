import { safeNextPath } from "./safe-redirect";

export type LoginReason = "expired" | "unavailable";

/** The sign-in page, optionally remembering where to return to and why the person is there. */
export function loginUrl(options: { next?: string | null; reason?: LoginReason } = {}): string {
  const params = new URLSearchParams();
  const next = safeNextPath(options.next, "");
  if (next && next !== "/") params.set("next", next);
  if (options.reason) params.set("reason", options.reason);
  const query = params.toString();
  return query ? `/login?${query}` : "/login";
}

/** Sends the browser through the session refresh and back to `next`. */
export const refreshUrl = (next: string | null | undefined): string =>
  `/api/session/refresh?next=${encodeURIComponent(safeNextPath(next))}`;
