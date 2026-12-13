import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api-error";

const api = vi.hoisted(() => ({ apiPost: vi.fn(), apiPatch: vi.fn() }));
const session = vi.hoisted(() => ({ requireStaff: vi.fn() }));
vi.mock("@/lib/api", () => api);
vi.mock("@/lib/session", () => session);

import { assignTrainingAction, completeTrainingAction, createModuleAction, updateModuleAction } from "../actions";

beforeEach(() => {
  session.requireStaff.mockResolvedValue({ id: "staff-1", role: "COORDINATOR" });
});

describe("createModuleAction", () => {
  it("sends the tidied module, with the minutes as a number", async () => {
    api.apiPost.mockResolvedValue({ id: "m1" });
    await createModuleAction({ title: " Safe lifting ", description: "How to move a person.", durationMinutes: "90" });
    expect(api.apiPost).toHaveBeenCalledWith("/training/modules", { title: "Safe lifting", description: "How to move a person.", durationMinutes: 90 });
  });

  it("stops a signed-out caller and bad input before the API", async () => {
    expect((await createModuleAction({ title: "x" })).ok).toBe(false);
    session.requireStaff.mockRejectedValue(new Error("NEXT_REDIRECT"));
    await expect(createModuleAction({ title: "Safe lifting", description: "d", durationMinutes: 60 })).rejects.toThrow("NEXT_REDIRECT");
    expect(api.apiPost).not.toHaveBeenCalled();
  });
});

describe("updateModuleAction", () => {
  it("switches a module off, or edits it", async () => {
    api.apiPatch.mockResolvedValue({});
    await updateModuleAction("m1", { isActive: false });
    expect(api.apiPatch).toHaveBeenLastCalledWith("/training/modules/m1", { isActive: false });
    await updateModuleAction("m1", { title: "New title", description: "New text", durationMinutes: 45 });
    expect(api.apiPatch).toHaveBeenLastCalledWith("/training/modules/m1", { title: "New title", description: "New text", durationMinutes: 45 });
  });

  it("refuses an empty change and an empty id", async () => {
    expect((await updateModuleAction("m1", {})).ok).toBe(false);
    expect((await updateModuleAction("", { isActive: true })).ok).toBe(false);
    expect(api.apiPatch).not.toHaveBeenCalled();
  });
});

describe("assignTrainingAction", () => {
  const form = { traineeId: "t1", moduleId: "m1", scheduledFor: "2026-12-10T10:00" };

  it("sends the time as a real instant: what was typed is India time", async () => {
    api.apiPost.mockResolvedValue({ id: "a1" });
    await assignTrainingAction(form);
    expect(api.apiPost).toHaveBeenCalledWith("/training/assignments", { traineeId: "t1", moduleId: "m1", scheduledFor: "2026-12-10T04:30:00.000Z" });
  });

  it("refuses a time that isn't a real date, on the right field", async () => {
    const result = await assignTrainingAction({ ...form, scheduledFor: "2026-02-31T10:00" });
    expect(result).toMatchObject({ ok: false, error: { fields: { scheduledFor: "Choose a date and time." } } });
    expect(api.apiPost).not.toHaveBeenCalled();
  });

  it("passes the API's 'already has this training' message on to the training field", async () => {
    api.apiPost.mockRejectedValue(new ApiError(400, "VALIDATION_ERROR", "Please check the highlighted details.", { fields: { moduleId: "This trainee already has this training." } }));
    expect(await assignTrainingAction(form)).toMatchObject({ ok: false, error: { fields: { moduleId: "This trainee already has this training." } } });
  });
});

describe("completeTrainingAction", () => {
  it("marks it done, and tells the second person it already is", async () => {
    api.apiPost.mockResolvedValueOnce({ id: "a1", status: "COMPLETED" });
    expect(await completeTrainingAction("a1")).toEqual({ ok: true, data: { id: "a1", status: "COMPLETED" } });
    expect(api.apiPost).toHaveBeenCalledWith("/training/assignments/a1/complete");
    api.apiPost.mockRejectedValueOnce(new ApiError(409, "INVALID_STATUS", "This training is already marked as completed."));
    expect(await completeTrainingAction("a1")).toMatchObject({ ok: false, error: { code: "INVALID_STATUS" } });
    expect((await completeTrainingAction("")).ok).toBe(false);
  });
});
