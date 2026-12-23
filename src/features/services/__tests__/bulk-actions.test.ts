// Server actions for hold and bulk changes: staff only, input checked, the right endpoint called.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api-error";

const api = vi.hoisted(() => ({ apiGet: vi.fn(), apiPost: vi.fn(), apiPatch: vi.fn(), apiDelete: vi.fn() }));
const session = vi.hoisted(() => ({ requireStaff: vi.fn() }));
vi.mock("@/lib/api", () => api);
vi.mock("@/lib/session", () => session);

import { activeTechniciansAction, applyBulkAction, checkBulkAction, holdServiceAction, releaseHoldAction } from "../actions";

beforeEach(() => {
  vi.clearAllMocks();
  session.requireStaff.mockResolvedValue({ id: "staff-1", role: "COORDINATOR" });
});

const result = { items: [], okCount: 0, failedCount: 0 };

describe("hold actions", () => {
  it("put on hold and take off hold call their endpoints", async () => {
    api.apiPost.mockResolvedValue({ id: "s 1" });
    await holdServiceAction("s 1");
    expect(api.apiPost).toHaveBeenLastCalledWith("/services/s%201/hold", {});
    await releaseHoldAction("s 1");
    expect(api.apiPost).toHaveBeenLastCalledWith("/services/s%201/release-hold", {});
    expect(session.requireStaff).toHaveBeenCalledTimes(2);
  });

  it("pass the API's refusal back in its words", async () => {
    api.apiPost.mockRejectedValue(new ApiError(409, "INVALID_STATUS", "This service is unassigned, so you can't put it on hold now."));
    expect(await holdServiceAction("s1")).toEqual({
      ok: false,
      error: expect.objectContaining({ code: "INVALID_STATUS", message: "This service is unassigned, so you can't put it on hold now." }),
    });
  });
});

describe("bulk actions", () => {
  it("check and apply send the same body to their endpoints", async () => {
    api.apiPost.mockResolvedValue(result);
    const body = { action: "hold", serviceIds: ["s1", "s2"] };
    expect(await checkBulkAction(body)).toEqual({ ok: true, data: result });
    expect(api.apiPost).toHaveBeenLastCalledWith("/services/bulk/check", body);
    await applyBulkAction(body);
    expect(api.apiPost).toHaveBeenLastCalledWith("/services/bulk", body);
  });

  it("refuse input that isn't a bulk change, without calling the API", async () => {
    for (const bad of [{ action: "hold", serviceIds: [] }, { action: "start", serviceIds: ["s1"] }, { action: "assign", serviceIds: ["s1"] }, null]) {
      const answer = await checkBulkAction(bad);
      expect(answer.ok).toBe(false);
    }
    expect(api.apiPost).not.toHaveBeenCalled();
  });

  it("check staff first", async () => {
    session.requireStaff.mockRejectedValue(new Error("redirect"));
    await expect(applyBulkAction({ action: "hold", serviceIds: ["s1"] })).rejects.toThrow("redirect");
    expect(api.apiPost).not.toHaveBeenCalled();
  });

  it("lists active technicians by name", async () => {
    api.apiGet.mockResolvedValue({ items: [{ id: "t1", name: "Asha", email: "a@x", phone: "1" }], nextCursor: null });
    expect(await activeTechniciansAction()).toEqual({ ok: true, data: { people: [{ id: "t1", name: "Asha" }], truncated: false } });
    expect(api.apiGet).toHaveBeenCalledWith("/users", { role: "TECHNICIAN", isActive: true, q: undefined, limit: 100 });
  });

  it("searches active technicians by name, and says when the list is cut at 100", async () => {
    api.apiGet.mockResolvedValue({ items: [{ id: "t1", name: "Asha" }], nextCursor: "more" });
    expect(await activeTechniciansAction(" ash ")).toEqual({ ok: true, data: { people: [{ id: "t1", name: "Asha" }], truncated: true } });
    expect(api.apiGet).toHaveBeenCalledWith("/users", { role: "TECHNICIAN", isActive: true, q: "ash", limit: 100 });
  });
});
