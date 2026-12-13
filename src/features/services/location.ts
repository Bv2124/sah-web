import type { LocationPoint } from "@/types/api";

/**
 * The newer of two positions: the one the page loaded (fresh on every refresh) and the last one pushed over the live
 * connection. Either can be missing.
 */
export function newest(a: LocationPoint | null, b: LocationPoint | null): LocationPoint | null {
  if (!a || !b) return a ?? b;
  return Date.parse(b.updatedAt) > Date.parse(a.updatedAt) ? b : a;
}
