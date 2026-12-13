import "server-only";
import { cacheLife, cacheTag, updateTag } from "next/cache";
import type { Meta } from "@/types/api";
import { callApi } from "./api-core";

/** The tag on the cached copy of GET /api/meta. */
export const META_TAG = "meta";

/**
 * The API's lists of labels (statuses, service types, regions, booking rules). Public and rarely changing, so it is
 * kept for a few minutes instead of being fetched by every page. New statuses or types added in the API show up here
 * without a portal change.
 */
export async function getMeta(): Promise<Meta> {
  "use cache";
  cacheLife("minutes");
  cacheTag(META_TAG);
  return callApi<Meta>("/meta");
}

/**
 * Throws the cached copy away after a change to what GET /api/meta lists (a region added, renamed or switched on or
 * off), so booking forms and filters show it on the very next read. Server actions only (Next's `updateTag`).
 */
export function refreshMeta(): void {
  updateTag(META_TAG);
}
