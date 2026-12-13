import { describe, expect, it } from "vitest";
import { canChangeRole, canEditPerson, canSwitchOff } from "../permissions";
import { profileDiff, type ProfileFormValues } from "../profile-form";
import { apiQueryFor, parsePeopleQuery, tabsFor } from "../query";
import { onboardSchema, updateInputSchema } from "../schemas";

describe("people list address", () => {
  it("shows technicians, all accounts, from the first page, when the address says nothing", () => {
    expect(parsePeopleQuery({}, "COORDINATOR")).toEqual({ tab: "technicians", q: undefined, region: undefined, status: "all", cursor: undefined });
  });

  it("reads the tab, search, region, account filter and page", () => {
    expect(parsePeopleQuery({ tab: "trainees", q: "  asha ", region: "r1", status: "off", cursor: "abc" }, "ADMIN")).toEqual({
      tab: "trainees",
      q: "asha",
      region: "r1",
      status: "off",
      cursor: "abc",
    });
  });

  it("falls back instead of failing on anything unreadable", () => {
    const query = parsePeopleQuery({ tab: "robots", status: "maybe", q: "x".repeat(200), cursor: "c".repeat(400) }, "ADMIN");
    expect(query).toMatchObject({ tab: "technicians", status: "all", q: undefined, cursor: undefined });
  });

  it("treats a blank search as no search, and takes the first of a repeated parameter", () => {
    expect(parsePeopleQuery({ q: "   " }, "ADMIN").q).toBeUndefined();
    expect(parsePeopleQuery({ tab: ["clients", "trainees"] }, "ADMIN").tab).toBe("clients");
  });

  it("shows the Coordinators tab to administrators only – and a coordinator typing it in gets the default tab", () => {
    expect(tabsFor("ADMIN").map((tab) => tab.key)).toEqual(["technicians", "trainees", "clients", "coordinators"]);
    expect(tabsFor("COORDINATOR").map((tab) => tab.key)).toEqual(["technicians", "trainees", "clients"]);
    expect(parsePeopleQuery({ tab: "coordinators" }, "COORDINATOR").tab).toBe("technicians");
    expect(parsePeopleQuery({ tab: "coordinators" }, "ADMIN").tab).toBe("coordinators");
  });

  it("turns the address into the API's list query", () => {
    expect(apiQueryFor(parsePeopleQuery({ tab: "trainees", q: "asha", region: "r1", status: "active", cursor: "c1" }, "ADMIN"), 20)).toEqual({
      role: "TRAINEE",
      q: "asha",
      regionId: "r1",
      isActive: true,
      cursor: "c1",
      limit: 20,
    });
    expect(apiQueryFor(parsePeopleQuery({ tab: "clients", status: "off" }, "ADMIN"), 20).isActive).toBe(false);
    expect(apiQueryFor(parsePeopleQuery({}, "ADMIN"), 20)).toMatchObject({ role: "TECHNICIAN", isActive: undefined });
  });
});

describe("what a profile page offers (the API still decides)", () => {
  const admin = { id: "a1", role: "ADMIN" as const };
  const coordinator = { id: "c1", role: "COORDINATOR" as const };

  it("lets staff edit trainees, technicians and clients", () => {
    for (const role of ["TRAINEE", "TECHNICIAN", "CLIENT"] as const) {
      expect(canEditPerson(admin, { id: "x", role }), `admin ${role}`).toBe(true);
      expect(canEditPerson(coordinator, { id: "x", role }), `coordinator ${role}`).toBe(true);
    }
  });

  it("keeps a coordinator away from other coordinators and administrators, but not from themselves", () => {
    expect(canEditPerson(coordinator, { id: "x", role: "ADMIN" })).toBe(false);
    expect(canEditPerson(coordinator, { id: "x", role: "COORDINATOR" })).toBe(false);
    expect(canEditPerson(coordinator, { id: "c1", role: "COORDINATOR" })).toBe(true);
    expect(canEditPerson(admin, { id: "x", role: "COORDINATOR" })).toBe(true);
  });

  it("lets only an administrator change a role – not their own, not an administrator's", () => {
    expect(canChangeRole(admin, { id: "x", role: "TRAINEE" })).toBe(true);
    expect(canChangeRole(admin, { id: "a1", role: "ADMIN" })).toBe(false);
    expect(canChangeRole(admin, { id: "other-admin", role: "ADMIN" })).toBe(false);
    expect(canChangeRole(coordinator, { id: "x", role: "TRAINEE" })).toBe(false);
  });

  it("never offers to turn off your own account", () => {
    expect(canSwitchOff(admin, { id: "a1", role: "ADMIN" })).toBe(false);
    expect(canSwitchOff(admin, { id: "x", role: "CLIENT" })).toBe(true);
    expect(canSwitchOff(coordinator, { id: "x", role: "COORDINATOR" })).toBe(false);
  });
});

describe("onboarding form check", () => {
  const good = { name: "Asha Rao", email: "asha@example.com", phone: "9876543210", regionId: "r1", role: "TRAINEE" as const };

  it("accepts a trainee with a region, and a coordinator without one", () => {
    expect(onboardSchema.safeParse(good).success).toBe(true);
    expect(onboardSchema.safeParse({ ...good, role: "COORDINATOR", regionId: "" }).success).toBe(true);
  });

  it("asks a trainee for a region, on the region field", () => {
    const result = onboardSchema.safeParse({ ...good, regionId: "" });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0]).toMatchObject({ path: ["regionId"], message: "Choose a region." });
  });

  it("only offers Trainee and Coordinator, and needs the basics", () => {
    for (const bad of [{ role: "ADMIN" }, { role: "TECHNICIAN" }, { name: "A" }, { email: "" }, { phone: "" }, { name: "x".repeat(81) }]) {
      expect(onboardSchema.safeParse({ ...good, ...bad }).success, JSON.stringify(bad)).toBe(false);
    }
  });
});

describe("update input check (what a server action may send on)", () => {
  it("takes any one change, and an empty region as 'none'", () => {
    expect(updateInputSchema.safeParse({ isActive: false }).success).toBe(true);
    expect(updateInputSchema.safeParse({ regionId: null }).success).toBe(true);
    expect(updateInputSchema.safeParse({ role: "COORDINATOR", name: "New Name" }).success).toBe(true);
  });

  it("refuses an empty change, wrong types and unknown roles", () => {
    expect(updateInputSchema.safeParse({}).success).toBe(false);
    expect(updateInputSchema.safeParse({ isActive: "false" }).success).toBe(false);
    expect(updateInputSchema.safeParse({ role: "BOSS" }).success).toBe(false);
    expect(updateInputSchema.safeParse(null).success).toBe(false);
  });

  it("drops anything that isn't a profile detail (no email, password or id gets through)", () => {
    expect(updateInputSchema.parse({ name: "Ok Name", email: "x@y.test", passwordHash: "x", id: "other" })).toEqual({ name: "Ok Name" });
  });
});

describe("profileDiff", () => {
  const before: ProfileFormValues = { name: "Asha Rao", phone: "+919876543210", regionId: "r1", role: "TRAINEE" };

  it("is null when nothing changed – including a name with stray spaces", () => {
    expect(profileDiff(before, { ...before }, true)).toBeNull();
    expect(profileDiff(before, { ...before, name: "  Asha Rao " }, true)).toBeNull();
  });

  it("sends only what changed", () => {
    expect(profileDiff(before, { ...before, name: "Asha K. Rao" }, false)).toEqual({ name: "Asha K. Rao" });
    expect(profileDiff(before, { ...before, phone: "9000000001", regionId: "r2" }, false)).toEqual({ phone: "9000000001", regionId: "r2" });
  });

  it("sends an emptied region as 'no region'", () => {
    expect(profileDiff(before, { ...before, regionId: "" }, false)).toEqual({ regionId: null });
  });

  it("leaves the role out unless the viewer may change it", () => {
    expect(profileDiff(before, { ...before, role: "COORDINATOR" }, false)).toBeNull();
    expect(profileDiff(before, { ...before, role: "COORDINATOR" }, true)).toEqual({ role: "COORDINATOR" });
  });
});
