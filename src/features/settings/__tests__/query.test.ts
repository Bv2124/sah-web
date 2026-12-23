import { describe, expect, it } from "vitest";
import { SETTINGS_TABS, parseSettingsQuery, settingsHref, settingsTabsFor } from "../query";

describe("the Settings page's sections", () => {
  it("lists Regions first, then Coordinators, Scheduling, Pricing and Holidays", () => {
    expect(SETTINGS_TABS.map((tab) => tab.label)).toEqual(["Regions", "Coordinators", "Scheduling", "Pricing", "Holidays"]);
  });

  it("opens Regions when the address names no section, or one it doesn't know", () => {
    expect(parseSettingsQuery({})).toEqual({ tab: "regions", adding: false });
    expect(parseSettingsQuery({ tab: "billing" })).toEqual({ tab: "regions", adding: false });
    expect(parseSettingsQuery({ tab: ["holidays", "regions"] }).tab).toBe("holidays");
  });

  it("opens the Add coordinator form only on the Coordinators section, with add=1", () => {
    expect(parseSettingsQuery({ tab: "coordinators", add: "1" })).toEqual({ tab: "coordinators", adding: true });
    expect(parseSettingsQuery({ tab: "coordinators", add: "yes" })).toEqual({ tab: "coordinators", adding: false });
    expect(parseSettingsQuery({ tab: "regions", add: "1" })).toEqual({ tab: "regions", adding: false });
  });

  it("gives coordinators only the Pricing section, whatever the address says", () => {
    expect(settingsTabsFor("COORDINATOR").map((tab) => tab.key)).toEqual(["pricing"]);
    expect(settingsTabsFor("ADMIN")).toBe(SETTINGS_TABS);
    expect(parseSettingsQuery({ tab: "holidays" }, "COORDINATOR")).toEqual({ tab: "pricing", adding: false });
    expect(parseSettingsQuery({ tab: "pricing" }, "ADMIN")).toEqual({ tab: "pricing", adding: false });
  });

  it("links to each section, Regions without a tab", () => {
    expect(settingsHref("regions")).toBe("/settings");
    expect(settingsHref("scheduling")).toBe("/settings?tab=scheduling");
    expect(settingsHref("coordinators", { add: "1" })).toBe("/settings?tab=coordinators&add=1");
  });
});
