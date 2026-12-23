import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api-error";

const api = vi.hoisted(() => ({ apiPut: vi.fn(), apiPost: vi.fn(), apiDelete: vi.fn() }));
const session = vi.hoisted(() => ({ requireAdmin: vi.fn() }));
vi.mock("@/lib/api", () => api);
vi.mock("@/lib/session", () => session);

import { addHolidayAction, removeHolidayAction, savePricingAction, saveSchedulingAction } from "../actions";
import { holidaySchema, schedulingSchema } from "../schemas";

beforeEach(() => {
  vi.resetAllMocks();
  session.requireAdmin.mockResolvedValue({ id: "admin-1", role: "ADMIN" });
});

describe("schedulingSchema", () => {
  it("reads the typed minutes as numbers", () => {
    expect(schedulingSchema.parse({ minGapMinutes: "90", overnightCooldownMinutes: " 240 " })).toEqual({ minGapMinutes: 90, overnightCooldownMinutes: 240 });
  });
  it("allows 0 (that rest switched off) and refuses negatives, fractions, words and too much", () => {
    expect(schedulingSchema.safeParse({ minGapMinutes: 0, overnightCooldownMinutes: 0 }).success).toBe(true);
    for (const bad of [-1, 1.5, "abc", 721]) expect(schedulingSchema.safeParse({ minGapMinutes: bad, overnightCooldownMinutes: 60 }).success, String(bad)).toBe(false);
    expect(schedulingSchema.safeParse({ minGapMinutes: 60, overnightCooldownMinutes: 1441 }).success).toBe(false);
  });
});

describe("holidaySchema", () => {
  it("needs a real day and a name, and tidies the name", () => {
    expect(holidaySchema.parse({ date: "2026-12-25", name: "  Christmas " })).toEqual({ date: "2026-12-25", name: "Christmas" });
    expect(holidaySchema.safeParse({ date: "2026-02-30", name: "x" }).success).toBe(false);
    expect(holidaySchema.safeParse({ date: "", name: "x" }).success).toBe(false);
    expect(holidaySchema.safeParse({ date: "2026-12-25", name: "  " }).success).toBe(false);
  });
});

describe("saveSchedulingAction", () => {
  it("sends the numbers to the API as an administrator", async () => {
    api.apiPut.mockResolvedValue({ minGapMinutes: 90 });
    const result = await saveSchedulingAction({ minGapMinutes: "90", overnightCooldownMinutes: "240" });
    expect(result.ok).toBe(true);
    expect(api.apiPut).toHaveBeenCalledWith("/settings/scheduling", { minGapMinutes: 90, overnightCooldownMinutes: 240 });
  });

  it("asks for an administrator first, and stops bad input before the API", async () => {
    expect((await saveSchedulingAction({ minGapMinutes: -5, overnightCooldownMinutes: 1 })).ok).toBe(false);
    session.requireAdmin.mockRejectedValue(new Error("NEXT_REDIRECT"));
    await expect(saveSchedulingAction({ minGapMinutes: 60, overnightCooldownMinutes: 60 })).rejects.toThrow("NEXT_REDIRECT");
    expect(api.apiPut).not.toHaveBeenCalled();
  });

  it("shows what the API refused", async () => {
    api.apiPut.mockRejectedValue(new ApiError(403, "FORBIDDEN", "You don't have permission to do that.", {}));
    const result = await saveSchedulingAction({ minGapMinutes: 60, overnightCooldownMinutes: 60 });
    expect(result).toMatchObject({ ok: false, error: { code: "FORBIDDEN", message: "You don't have permission to do that." } });
  });
});

describe("savePricingAction", () => {
  const body = { hourlyRatePaise: { HOUSEHOLD: 25010, MEAL_PREP: 25000, GARDENING: 30000, ELDER_CARE: 35000, OTHER: 25000 }, overnightMultiplierBp: 15000, techShareBp: 7000 };

  it("sends whole paise and basis points to the API as an administrator", async () => {
    api.apiPut.mockResolvedValue({ ...body, placeholder: false });
    const result = await savePricingAction(body);
    expect(result.ok).toBe(true);
    expect(api.apiPut).toHaveBeenCalledWith("/settings/pricing", body);
  });

  it("stops fractions and missing numbers before the API", async () => {
    for (const bad of [
      { ...body, overnightMultiplierBp: 1.5 },
      { ...body, techShareBp: "70" },
      { ...body, hourlyRatePaise: { HOUSEHOLD: 250.1 } },
      { ...body, hourlyRatePaise: { HOUSEHOLD: 0 } },
      { hourlyRatePaise: body.hourlyRatePaise },
      null,
    ]) {
      expect((await savePricingAction(bad)).ok).toBe(false);
    }
    expect(api.apiPut).not.toHaveBeenCalled();
  });

  it("asks for an administrator first", async () => {
    session.requireAdmin.mockRejectedValue(new Error("NEXT_REDIRECT"));
    await expect(savePricingAction(body)).rejects.toThrow("NEXT_REDIRECT");
    expect(api.apiPut).not.toHaveBeenCalled();
  });

  it("passes the API's field messages on under its own names", async () => {
    api.apiPut.mockRejectedValue(
      new ApiError(400, "VALIDATION_ERROR", "Please check the highlighted details.", { fields: { "hourlyRatePaise.HOUSEHOLD": "Too high.", techShareBp: "Too low." } }),
    );
    expect(await savePricingAction(body)).toMatchObject({ ok: false, error: { fields: { "hourlyRatePaise.HOUSEHOLD": "Too high.", techShareBp: "Too low." } } });
  });
});

describe("holiday actions", () => {
  it("adds a holiday and hands back how many services are on the day", async () => {
    api.apiPost.mockResolvedValue({ id: "h1", date: "2026-12-25", name: "Christmas", servicesOnThatDay: 2 });
    const result = await addHolidayAction({ date: "2026-12-25", name: "Christmas" });
    expect(api.apiPost).toHaveBeenCalledWith("/holidays", { date: "2026-12-25", name: "Christmas" });
    expect(result).toMatchObject({ ok: true, data: { servicesOnThatDay: 2 } });
  });

  it("removes one by id, and refuses an empty id", async () => {
    api.apiDelete.mockResolvedValue(undefined);
    expect((await removeHolidayAction("h 1")).ok).toBe(true);
    expect(api.apiDelete).toHaveBeenCalledWith("/holidays/h%201");
    expect((await removeHolidayAction("")).ok).toBe(false);
    expect(api.apiDelete).toHaveBeenCalledTimes(1);
  });

  it("never reaches the API when the caller isn't an administrator", async () => {
    session.requireAdmin.mockRejectedValue(new Error("NEXT_REDIRECT"));
    await expect(addHolidayAction({ date: "2026-12-25", name: "x" })).rejects.toThrow("NEXT_REDIRECT");
    await expect(removeHolidayAction("h1")).rejects.toThrow("NEXT_REDIRECT");
    expect(api.apiPost).not.toHaveBeenCalled();
    expect(api.apiDelete).not.toHaveBeenCalled();
  });
});
