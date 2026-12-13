import { describe, expect, it } from "vitest";
import type { AvailablePerson, Meta } from "@/types/api";
import { availableRoleFor, pickerRows } from "../assignment";
import { bookingWindowHint, pointFrom, quoteKey, startIsFixed, timesOf } from "../booking";
import { newest } from "../location";
import { SERVICE_TABS, apiQueryFor, isFiltered, listParams, parseServicesQuery } from "../query";
import { cancelSchema, changeTimesSchema, serviceFormSchema } from "../schemas";
import { timelineSteps } from "../timeline";

describe("services table address", () => {
  it("opens on Upcoming, first page, no filters", () => {
    const query = parseServicesQuery({});
    expect(query).toEqual({ tab: "upcoming", q: undefined, region: undefined, technician: undefined, sample: "all", from: undefined, to: undefined, cursor: undefined });
    expect(isFiltered(query)).toBe(false);
  });

  it("drops what it can't read instead of failing", () => {
    const query = parseServicesQuery({ tab: "nope", sample: "maybe", from: "2026-02-31", to: "tomorrow", q: "x".repeat(81), cursor: "" });
    expect(query).toMatchObject({ tab: "upcoming", sample: "all", from: undefined, to: undefined, q: undefined, cursor: undefined });
  });

  it("keeps the first of repeated values, and trims the search", () => {
    expect(parseServicesQuery({ tab: ["completed", "all"], q: "  SAH-000012 " })).toMatchObject({ tab: "completed", q: "SAH-000012" });
  });

  it("turns a tab into the API's scope and status", () => {
    expect(apiQueryFor(parseServicesQuery({}), 20)).toMatchObject({ scope: "upcoming", status: undefined, limit: 20 });
    expect(apiQueryFor(parseServicesQuery({ tab: "on-hold" }), 20)).toMatchObject({ scope: "upcoming", status: "ON_HOLD" });
    expect(apiQueryFor(parseServicesQuery({ tab: "cancelled" }), 20)).toMatchObject({ scope: "past", status: "CANCELLED" });
    expect(apiQueryFor(parseServicesQuery({ tab: "all" }), 20)).toMatchObject({ scope: undefined, status: undefined });
  });

  it("sends days as the first and last moment of those days in India", () => {
    const api = apiQueryFor(parseServicesQuery({ from: "2026-12-10", to: "2026-12-11", sample: "sample", region: "r1", technician: "t1" }), 20);
    expect(api).toMatchObject({
      from: "2026-12-09T18:30:00.000Z",
      to: "2026-12-11T18:29:59.999Z",
      isSample: true,
      regionId: "r1",
      technicianId: "t1",
    });
    expect(apiQueryFor(parseServicesQuery({ sample: "regular" }), 20).isSample).toBe(false);
  });

  it("builds links that keep the filters but not the page, and leave defaults out", () => {
    const query = parseServicesQuery({ tab: "upcoming", q: "Asha", sample: "all", cursor: "c1" });
    expect(listParams(query)).toEqual({ tab: null, q: "Asha", region: undefined, technician: undefined, sample: null, from: undefined, to: undefined });
    expect(isFiltered(query)).toBe(true);
  });

  it("has a unique key for every tab, and a status or a label for each", () => {
    const keys = SERVICE_TABS.map((tab) => tab.key);
    expect(new Set(keys).size).toBe(keys.length);
    for (const tab of SERVICE_TABS) expect("status" in tab || "label" in tab).toBe(true);
  });
});

describe("booking form check", () => {
  const good = {
    clientId: "c1",
    type: "ELDER_CARE",
    regionId: "r1",
    address: "12 Lake Road",
    lat: "11.0168",
    lng: 76.9558,
    priority: "MEDIUM",
    careNotes: "Needs help after lunch.",
    paymentMode: "PAY_AFTER",
    serviceDate: "2026-12-11",
    startTime: "09:30",
    endTime: "11:30",
    overnight: false,
    isSample: false,
    extensionApproved: false,
  };

  it("reads coordinates typed as text", () => {
    expect(serviceFormSchema.parse(good)).toMatchObject({ lat: 11.0168, lng: 76.9558 });
  });

  it("asks for the map when there is no pin, in words", () => {
    const result = serviceFormSchema.safeParse({ ...good, lat: "", lng: "  " });
    expect(result.error?.issues.map((issue) => [issue.path.join("."), issue.message])).toEqual([
      ["lat", "Choose the place on the map."],
      ["lng", "Choose the place on the map."],
    ]);
    expect(serviceFormSchema.safeParse({ ...good, lat: "95" }).success).toBe(false);
  });

  it("needs the client, a real time and the other inputs", () => {
    const message = (change: Record<string, unknown>) => serviceFormSchema.safeParse({ ...good, ...change }).error?.issues[0]?.message;
    expect(message({ clientId: "" })).toBe("Choose the client.");
    expect(message({ startTime: "9:30" })).toBe("Enter a start time like 09:30.");
    expect(message({ endTime: "24:00" })).toBe("Enter an end time like 11:30.");
    expect(message({ serviceDate: "11/12/2026" })).toBe("Choose a date.");
    expect(message({ address: "1 A" })).toBe("Enter the address (at least 5 characters).");
    expect(message({ careNotes: "   " })).toBe("Add a few care notes.");
    expect(message({ type: "" })).toBe("Choose the kind of service.");
  });

  it("checks Change times and Cancel the same way", () => {
    expect(changeTimesSchema.safeParse({ serviceDate: "2026-12-11", startTime: "10:00", endTime: "15:00", overnight: false, extensionApproved: true }).success).toBe(true);
    expect(changeTimesSchema.safeParse({ serviceDate: "2026-12-11", startTime: "10:00", endTime: "15:00" }).success).toBe(false);
    expect(cancelSchema.safeParse({ cancelReason: "" }).error?.issues[0]?.message).toBe("Choose a reason.");
    expect(cancelSchema.safeParse({ cancelReason: "OTHER", cancelNote: "x".repeat(501) }).success).toBe(false);
  });
});

describe("booking helpers", () => {
  const window: Meta["bookingWindow"] = { start: "06:00", end: "22:00", minDurationMinutes: 30, standardMaxDurationMinutes: 240, minLeadMinutes: 60 };

  it("explains the booking window from GET /api/meta", () => {
    expect(bookingWindowHint(window)).toBe("Between 06:00 and 22:00, from 30 min to 4 h. Outside those hours, switch on “Overnight visit”.");
  });

  it("knows when a quote no longer matches the form", () => {
    const base = { type: "HOUSEHOLD", serviceDate: "2026-12-11", startTime: "09:00", endTime: "10:00", overnight: false, extensionApproved: false };
    expect(quoteKey(base)).toBe(quoteKey({ ...base }));
    expect(quoteKey(base)).not.toBe(quoteKey({ ...base, endTime: "11:00" }));
    expect(quoteKey(base)).not.toBe(quoteKey({ ...base, extensionApproved: true }));
    // Switches that haven't been touched count as off.
    expect(quoteKey({ ...base, overnight: undefined })).toBe(quoteKey(base));
  });

  it("shows a service's times in India time for the Change times boxes", () => {
    expect(timesOf({ startAt: "2026-12-11T03:30:00.000Z", endAt: "2026-12-11T08:30:00.000Z", overnight: false, extensionApproved: true })).toEqual({
      serviceDate: "2026-12-11",
      startTime: "09:00",
      endTime: "14:00",
      overnight: false,
      extensionApproved: true,
    });
  });

  it("fixes the start once a service has started", () => {
    expect(["IN_PROGRESS", "ON_HOLD"].every((status) => startIsFixed(status as never))).toBe(true);
    expect(["UNASSIGNED", "ASSIGNED"].some((status) => startIsFixed(status as never))).toBe(false);
  });

  it("reads a pin from the boxes only when both numbers are usable", () => {
    expect(pointFrom("11.5", 76)).toEqual({ lat: 11.5, lng: 76 });
    expect(pointFrom("", "76")).toBeNull();
    expect(pointFrom("abc", "76")).toBeNull();
    expect(pointFrom(91, 76)).toBeNull();
    expect(pointFrom(undefined, undefined)).toBeNull();
  });
});

describe("who can be picked", () => {
  const person = (id: string, role: "TECHNICIAN" | "TRAINEE", available = true, reason: string | null = null): AvailablePerson => ({
    id,
    name: id,
    role,
    regionId: null,
    available,
    reason,
  });
  const people = [person("busy-tech", "TECHNICIAN", false, "This person already has SAH-000012 on Thu 11 Dec, 14:00–16:00."), person("tech", "TECHNICIAN"), person("trainee", "TRAINEE")];

  it("asks the API for technicians to lead a regular service, and for everyone otherwise", () => {
    expect(availableRoleFor("primary", false)).toBe("TECHNICIAN");
    expect(availableRoleFor("primary", true)).toBe("TRAINEE");
    expect(availableRoleFor("co-tech", false)).toBe("TRAINEE");
  });

  it("lists free people first and says why the others can't be chosen", () => {
    const rows = pickerRows(people, { purpose: "co-tech", isSample: false, onService: new Set(["tech"]) });
    expect(rows.map((row) => [row.id, row.blockedBecause])).toEqual([
      ["trainee", null],
      ["busy-tech", "This person already has SAH-000012 on Thu 11 Dec, 14:00–16:00."],
      ["tech", "Already on this service."],
    ]);
  });

  it("offers only trainees to lead a sample service", () => {
    expect(pickerRows(people, { purpose: "primary", isSample: true, onService: new Set() }).map((row) => row.id)).toEqual(["trainee"]);
  });

  it("gives a busy person a reason even when the API sent none", () => {
    expect(pickerRows([person("x", "TECHNICIAN", false)], { purpose: "primary", isSample: false, onService: new Set() })[0]?.blockedBecause).toBe("Busy at this time.");
  });
});

describe("progress steps", () => {
  const reasons: Meta["cancelReasons"] = [{ value: "OTHER", label: "Other (note required)", noteRequired: true }];
  const base = {
    status: "ASSIGNED" as const,
    createdAt: "2026-12-01T04:00:00.000Z",
    primary: { id: "t1", name: "Asha", phone: "+919800000000", assignedAt: "2026-12-01T05:00:00.000Z" },
    startedAt: null,
    completedAt: null,
    cancelledAt: null,
    cancelReason: null,
    cancelNote: null,
  };

  it("shows what has happened and what is still to come", () => {
    expect(timelineSteps(base, reasons).map((step) => [step.label, step.state])).toEqual([
      ["Booked", "done"],
      ["Assigned to Asha", "done"],
      ["Started", "later"],
      ["Completed", "later"],
    ]);
  });

  it("marks a pause as the current step", () => {
    const steps = timelineSteps({ ...base, status: "ON_HOLD", startedAt: "2026-12-02T04:00:00.000Z" }, reasons);
    expect(steps.find((step) => step.state === "now")?.label).toMatch(/On hold/);
  });

  it("ends a cancelled service with the reason and the note, without steps that never happened", () => {
    const steps = timelineSteps({ ...base, status: "CANCELLED", primary: null, cancelledAt: "2026-12-02T04:00:00.000Z", cancelReason: "OTHER", cancelNote: "Family visiting" }, reasons);
    expect(steps.map((step) => step.label)).toEqual(["Booked", "Cancelled"]);
    expect(steps[1]).toMatchObject({ state: "stopped", detail: "Other (note required) – Family visiting" });
  });
});

describe("live position", () => {
  const at = (updatedAt: string) => ({ lat: 1, lng: 2, accuracy: null, updatedAt });

  it("keeps whichever position is newer", () => {
    const older = at("2026-12-10T08:00:00.000Z");
    const newer = at("2026-12-10T08:05:00.000Z");
    expect(newest(older, newer)).toBe(newer);
    expect(newest(newer, older)).toBe(newer);
    expect(newest(null, older)).toBe(older);
    expect(newest(older, null)).toBe(older);
    expect(newest(null, null)).toBeNull();
  });
});
