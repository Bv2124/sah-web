import { z } from "zod";
import { firstParam } from "@/lib/query-params";
import { withParams } from "@/lib/url";

// The Settings page's sections live in the address (?tab=…), so a reload or a shared link opens the same one.
// Regions come first and are the default, so they need no `tab` in the address.

export const SETTINGS_PATH = "/settings";

export const SETTINGS_TABS = [
  { key: "regions", label: "Regions" },
  { key: "coordinators", label: "Coordinators" },
  { key: "scheduling", label: "Scheduling" },
  { key: "holidays", label: "Holidays" },
] as const;

export type SettingsTab = (typeof SETTINGS_TABS)[number]["key"];

const schema = z.object({
  tab: z.enum(["regions", "coordinators", "scheduling", "holidays"]).catch("regions"),
  /** "?add=1" on the Coordinators tab opens the "Add coordinator" form. */
  add: z
    .literal("1")
    .optional()
    .catch(undefined)
    .transform((value) => value === "1"),
});

export function parseSettingsQuery(params: Record<string, string | string[] | undefined>): { tab: SettingsTab; adding: boolean } {
  const parsed = schema.parse({ tab: firstParam(params["tab"]), add: firstParam(params["add"]) });
  return { tab: parsed.tab, adding: parsed.tab === "coordinators" && parsed.add };
}

/** The address of a section (its filters start empty). */
export const settingsHref = (tab: SettingsTab, extra: Record<string, string | null> = {}) =>
  withParams(SETTINGS_PATH, { tab: tab === "regions" ? null : tab, ...extra });
