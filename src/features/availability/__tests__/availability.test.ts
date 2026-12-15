import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api-error";

const api = vi.hoisted(() => ({ apiPut: vi.fn(), apiPost: vi.fn(), apiDelete: vi.fn() }));
const session = vi.hoisted(() => ({ requireStaff: vi.fn() }));
vi.mock("@/lib/api", () => api);
vi.mock("@/lib/session", () => session);

import { addTimeOffAction, removeTimeOffAction, saveWeeklyAction } from "../actions";
import { WEEK_ORDER, endFromInput, endToInput, rowsFrom, suggestedWeek, toWeeklyBody, weekSummary } from "../week";

beforeEach(() => {
  vi.resetAllMocks();
  session.requireStaff.mockResolvedValue({ id: "staff-1", role: "COORDINATOR" });
});

describe("the week as rows", () => {
  it("suggests Monday to Friday 09:00–18:00 when none is saved, Monday first", () => {
    const rows = rowsFrom({ weeklySet: false, weekly: [] });
    expect(rows).toEqual(suggestedWeek());
    expect(rows.map((r) => r.weekday)).toEqual([...WEEK_ORDER]);
    expect(rows.filter((r) => r.working).map((r) => r.weekday)).toEqual([1, 2, 3, 4, 5]);
  });

  it("shows a saved week with each day's hours, and a missing day as a day off", () => {
    const rows = rowsFrom({
      weeklySet: true,
      weekly: [
        { weekday: 1, isOff: false, startTime: "06:00", endTime: "24:00" },
        { weekday: 0, isOff: true, startTime: "09:00", endTime: "18:00" },
      ],
    });
    expect(rows[0]).toEqual({ weekday: 1, working: true, startTime: "06:00", endTime: "24:00" });
    expect(rows.find((r) => r.weekday === 0)?.working).toBe(false);
    expect(rows.find((r) => r.weekday === 3)?.working).toBe(false);
  });

  it("sends hours for working days only", () => {
    const body = toWeeklyBody(suggestedWeek());
    expect(body.days).toHaveLength(7);
    expect(body.days[0]).toEqual({ weekday: 1, isOff: false, startTime: "09:00", endTime: "18:00" });
    expect(body.days[6]).toEqual({ weekday: 0, isOff: true });
  });

  it("types the end of the day as 00:00 and sends 24:00", () => {
    expect(endToInput("24:00")).toBe("00:00");
    expect(endFromInput("00:00")).toBe("24:00");
    expect(endFromInput("17:30")).toBe("17:30");
  });

  it("says in words what the week means", () => {
    expect(weekSummary({ weeklySet: false, weekly: [] })).toMatch(/any day and time/);
    expect(weekSummary({ weeklySet: true, weekly: [] })).toMatch(/can't be given any service/);
    expect(weekSummary({ weeklySet: true, weekly: [{ weekday: 2, isOff: false, startTime: "09:00", endTime: "17:00" }] })).toMatch(/Works 1 day a week/);
  });
});

describe("saveWeeklyAction", () => {
  const week = toWeeklyBody(suggestedWeek());

  it("sends the week for that person, as staff", async () => {
    api.apiPut.mockResolvedValue({ weeklySet: true });
    expect((await saveWeeklyAction("p 1", week)).ok).toBe(true);
    expect(api.apiPut).toHaveBeenCalledWith("/availability/people/p%201/weekly", week);
  });

  it("clears with an empty list, and refuses nonsense before the API", async () => {
    api.apiPut.mockResolvedValue({});
    await saveWeeklyAction("p1", { days: [] });
    expect(api.apiPut).toHaveBeenLastCalledWith("/availability/people/p1/weekly", { days: [] });
    expect((await saveWeeklyAction("p1", { days: [{ weekday: 9, isOff: true }] })).ok).toBe(false);
    expect((await saveWeeklyAction("", week)).ok).toBe(false);
    expect(api.apiPut).toHaveBeenCalledTimes(1);
  });

  it("shows what the API refused", async () => {
    api.apiPut.mockRejectedValue(new ApiError(404, "NOT_FOUND", "We couldn't find that technician.", {}));
    expect(await saveWeeklyAction("p1", week)).toMatchObject({ ok: false, error: { code: "NOT_FOUND" } });
  });
});

describe("addTimeOffAction", () => {
  it("reads the typed times as India time and trims the note", async () => {
    api.apiPost.mockResolvedValue({});
    await addTimeOffAction("p1", { startAt: "2026-12-20T09:00", endAt: "2026-12-21T09:00", note: " Wedding " });
    expect(api.apiPost).toHaveBeenCalledWith("/availability/people/p1/time-off", {
      startAt: "2026-12-20T03:30:00.000Z",
      endAt: "2026-12-21T03:30:00.000Z",
      note: "Wedding",
    });
  });

  it("leaves an empty note out, and names a time that isn't real", async () => {
    api.apiPost.mockResolvedValue({});
    await addTimeOffAction("p1", { startAt: "2026-12-20T09:00", endAt: "2026-12-20T18:00", note: "  " });
    expect(api.apiPost.mock.calls[0]![1]).not.toHaveProperty("note");
    const bad = await addTimeOffAction("p1", { startAt: "2026-02-31T09:00", endAt: "2026-12-20T18:00" });
    expect(bad).toMatchObject({ ok: false, error: { fields: { startAt: "Choose a date and time." } } });
    expect(api.apiPost).toHaveBeenCalledTimes(1);
  });
});

describe("removeTimeOffAction", () => {
  it("removes one by id", async () => {
    api.apiDelete.mockResolvedValue({});
    await removeTimeOffAction("p1", "t 1");
    expect(api.apiDelete).toHaveBeenCalledWith("/availability/people/p1/time-off/t%201");
    expect((await removeTimeOffAction("p1", "")).ok).toBe(false);
  });

  it("never reaches the API when the caller isn't staff", async () => {
    session.requireStaff.mockRejectedValue(new Error("NEXT_REDIRECT"));
    await expect(removeTimeOffAction("p1", "t1")).rejects.toThrow("NEXT_REDIRECT");
    await expect(saveWeeklyAction("p1", { days: [] })).rejects.toThrow("NEXT_REDIRECT");
    await expect(addTimeOffAction("p1", {})).rejects.toThrow("NEXT_REDIRECT");
    expect(api.apiDelete).not.toHaveBeenCalled();
    expect(api.apiPut).not.toHaveBeenCalled();
    expect(api.apiPost).not.toHaveBeenCalled();
  });
});
