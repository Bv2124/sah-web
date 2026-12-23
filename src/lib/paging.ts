// Lists that the API cuts off. A cut-off list must never look like the whole list: the screens either follow the
// pages (`collectPages`) or say, in words, that only the first ones are shown and how to narrow them (`cappedNote`).
// Pure and free of Next.js, so it is used on both sides and tested without a browser.
import type { Page } from "@/types/api";

/** What a capped list may carry: the API's cursor for the next page, and – on the lists that are not paged – `truncated`. */
export interface Capped {
  nextCursor?: string | null | undefined;
  truncated?: boolean | undefined;
}

/**
 * Whether the API left people out. Old and new shapes are both read: a paged list says so with a `nextCursor`, an
 * unpaged one (`/technicians/available`, `/reports/technicians`) with `truncated: true`. Missing fields mean "no".
 */
export const isCapped = (list: Capped): boolean => list.truncated === true || (typeof list.nextCursor === "string" && list.nextCursor !== "");

/** Case-insensitive "contains", used to keep a list honest if an older API ignored the search words. */
export const nameMatches = (name: string, text: string): boolean => name.toLowerCase().includes(text.trim().toLowerCase());

/** "Showing the first 100 – search to narrow." (or "…type more of the name to narrow."), for under a capped list. */
export const cappedNote = (shown: number, what: string): string => `Showing the first ${shown} ${what} – search to narrow.`;

/**
 * Follows `nextCursor` until the list ends or `maxPages` pages have been read (a guard against a runaway list). `truncated`
 * is true only when pages were left unread.
 */
export async function collectPages<T>(
  getPage: (cursor: string | undefined) => Promise<Page<T>>,
  { maxPages = 10 }: { maxPages?: number } = {},
): Promise<{ items: T[]; truncated: boolean }> {
  const items: T[] = [];
  let cursor: string | undefined;
  for (let pageNumber = 0; pageNumber < maxPages; pageNumber += 1) {
    const page = await getPage(cursor);
    items.push(...page.items);
    if (!page.nextCursor || page.nextCursor === cursor) return { items, truncated: false };
    cursor = page.nextCursor;
  }
  return { items, truncated: true };
}
