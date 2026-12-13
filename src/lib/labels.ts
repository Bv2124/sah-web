import type { Option } from "@/types/api";

/** The plain-language label for a code (statuses, service types…), using the lists the API publishes in GET /api/meta. */
export function labelOf(options: readonly Option[], value: string | null | undefined): string {
  if (!value) return "—";
  return options.find((option) => option.value === value)?.label ?? humanize(value);
}

/** A readable fallback for a code the portal doesn't know yet (a newer API): "ON_HOLD" → "On hold". */
export function humanize(code: string): string {
  const words = code.toLowerCase().replace(/_/g, " ");
  return words.charAt(0).toUpperCase() + words.slice(1);
}
