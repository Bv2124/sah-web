import { describe, expect, it } from "vitest";
import type { Role } from "@/types/api";
import { NAV_ITEMS, homePathFor, isAdmin, isStaff, navFor, roleLabel } from "../roles";

const ALL: Role[] = ["ADMIN", "COORDINATOR", "TECHNICIAN", "TRAINEE", "CLIENT"];

describe("roles", () => {
  it("staff are admins and coordinators only", () => {
    expect(ALL.filter(isStaff)).toEqual(["ADMIN", "COORDINATOR"]);
    expect(ALL.filter(isAdmin)).toEqual(["ADMIN"]);
  });

  it("sends staff to the dashboard and everyone else to My services", () => {
    expect(homePathFor("ADMIN")).toBe("/dashboard");
    expect(homePathFor("COORDINATOR")).toBe("/dashboard");
    for (const role of ["TECHNICIAN", "TRAINEE", "CLIENT"] as const) expect(homePathFor(role)).toBe("/my");
  });

  it("names every role in words, never the code", () => {
    for (const role of ALL) expect(roleLabel(role)).not.toBe(role);
    expect(roleLabel("COORDINATOR")).toBe("Coordinator");
  });

  it("shows coordinators every staff page, Settings too (they can read the prices there)", () => {
    const labels = navFor("COORDINATOR").map((item) => item.label);
    expect(labels).toEqual(["Dashboard", "Services", "People", "Training", "Requests", "Payments", "Activity", "Settings"]);
  });

  it("adds Settings for administrators", () => {
    expect(navFor("ADMIN").map((item) => item.label)).toContain("Settings");
  });

  it.each(["TECHNICIAN", "TRAINEE", "CLIENT"] as const)("shows %s only My services", (role) => {
    expect(navFor(role).map((item) => item.href)).toEqual(["/my"]);
  });

  it("has one entry per address", () => {
    const hrefs = NAV_ITEMS.map((item) => item.href);
    expect(new Set(hrefs).size).toBe(hrefs.length);
  });
});
