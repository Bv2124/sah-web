// The pure part of changing several services at once: what is sent, and the words shown about the answer.
import { describe, expect, it } from "vitest";
import type { BulkResult } from "@/types/api";
import { BULK_KINDS, STATUS_KINDS, appliedSummary, blockedItems, blockedLine, shiftInMinutes, toBulkChange } from "../bulk";

const ids = ["s1", "s2"];

describe("toBulkChange", () => {
  it("needs at least one service", () => {
    expect(toBulkChange("hold", [], {})).toEqual({ ok: false, fields: { serviceIds: "Choose at least one service." } });
  });

  it("status changes with nothing to fill in", () => {
    for (const kind of ["unassign", "hold", "release-hold"] as const) {
      expect(toBulkChange(kind, ids, {})).toEqual({ ok: true, body: { action: kind, serviceIds: ids } });
    }
  });

  it("assigning needs a technician", () => {
    expect(toBulkChange("assign", ids, {})).toEqual({ ok: false, fields: { userId: "Choose a technician." } });
    expect(toBulkChange("assign", ids, { userId: "t1" })).toEqual({ ok: true, body: { action: "assign", serviceIds: ids, userId: "t1" } });
  });

  it("cancelling needs a reason; an empty note is left out", () => {
    expect(toBulkChange("cancel", ids, {})).toEqual({ ok: false, fields: { cancelReason: "Choose a reason." } });
    expect(toBulkChange("cancel", ids, { cancelReason: "CLIENT_REQUEST", cancelNote: "  " })).toEqual({
      ok: true,
      body: { action: "cancel", serviceIds: ids, cancelReason: "CLIENT_REQUEST" },
    });
    expect(toBulkChange("cancel", ids, { cancelReason: "OTHER", cancelNote: " Rain " })).toMatchObject({ ok: true, body: { cancelNote: "Rain" } });
  });

  it("moving to a date needs the date", () => {
    expect(toBulkChange("change-times", ids, { timesMode: "date" })).toEqual({ ok: false, fields: { serviceDate: "Choose a date." } });
    expect(toBulkChange("change-times", ids, { timesMode: "date", serviceDate: "2026-12-24" })).toEqual({
      ok: true,
      body: { action: "change-times", serviceIds: ids, times: { mode: "date", serviceDate: "2026-12-24" } },
    });
  });

  it("setting times needs date, start and end", () => {
    expect(toBulkChange("change-times", ids, { timesMode: "set" })).toEqual({
      ok: false,
      fields: { serviceDate: "Choose a date.", startTime: "Enter a start time like 09:30.", endTime: "Enter an end time like 11:30." },
    });
    expect(
      toBulkChange("change-times", ids, { timesMode: "set", serviceDate: "2026-12-24", startTime: "09:00", endTime: "11:00" }),
    ).toEqual({
      ok: true,
      body: { action: "change-times", serviceIds: ids, times: { mode: "set", serviceDate: "2026-12-24", startTime: "09:00", endTime: "11:00", overnight: false } },
    });
  });

  it("shifting needs a non-zero whole amount of at most 7 days", () => {
    expect(toBulkChange("change-times", ids, { timesMode: "shift" })).toEqual({ ok: false, fields: { shift: "Enter how much to move the services by." } });
    expect(toBulkChange("change-times", ids, { timesMode: "shift", shiftHours: "1.5x" })).toEqual({
      ok: false,
      fields: { shift: "Use whole numbers for days, hours and minutes." },
    });
    expect(toBulkChange("change-times", ids, { timesMode: "shift", shiftDays: "8" })).toEqual({ ok: false, fields: { shift: "Move by at most 7 days." } });
    expect(toBulkChange("change-times", ids, { timesMode: "shift", shiftHours: "2", shiftDirection: "earlier" })).toEqual({
      ok: true,
      body: { action: "change-times", serviceIds: ids, times: { mode: "shift", minutes: -120 } },
    });
  });
});

describe("shiftInMinutes", () => {
  it("adds days, hours and minutes, negative when earlier", () => {
    expect(shiftInMinutes({ shiftDays: "1", shiftHours: "2", shiftMinutes: "30" })).toBe(1590);
    expect(shiftInMinutes({ shiftMinutes: "45", shiftDirection: "earlier" })).toBe(-45);
    expect(shiftInMinutes({})).toBe(0);
  });
});

describe("the words about the answer", () => {
  const result: BulkResult = {
    items: [
      { id: "s1", code: "SAH-000001", status: "ASSIGNED", ok: true },
      { id: "s2", code: "SAH-000002", status: "COMPLETED", ok: false, error: { code: "INVALID_STATUS", message: "This service is completed, so you can't put it on hold now." } },
      { id: "s3", code: null, status: null, ok: false, error: { code: "NOT_FOUND", message: "We couldn't find this service." } },
    ],
    okCount: 1,
    failedCount: 2,
  };

  it("lists the services that can't take the change, with the API's reason", () => {
    expect(blockedItems(result).map(blockedLine)).toEqual([
      "SAH-000002 – This service is completed, so you can't put it on hold now.",
      "A service – We couldn't find this service.",
    ]);
  });

  it("sums up what was applied", () => {
    expect(appliedSummary(result)).toBe("1 service changed. 2 services couldn’t be changed – see the list.");
    expect(appliedSummary({ items: [], okCount: 3, failedCount: 0 })).toBe("3 services changed.");
    expect(appliedSummary({ items: [], okCount: 0, failedCount: 2 })).toBe("Nothing was changed.");
  });

  it("offers every status change, cancel last and heart-red", () => {
    expect(STATUS_KINDS).toEqual(["assign", "unassign", "hold", "release-hold", "cancel"]);
    expect(BULK_KINDS.cancel.destructive).toBe(true);
    expect(BULK_KINDS.hold.title(1)).toBe("Put 1 service on hold");
    expect(BULK_KINDS.hold.title(3)).toBe("Put 3 services on hold");
  });
});
