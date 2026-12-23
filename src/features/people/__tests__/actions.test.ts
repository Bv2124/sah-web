import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api-error";

// The server actions are public doors. What matters here: they ask who is calling, check what was sent, send the API
// only what is allowed (an empty region becomes "no region"), and pass the API's refusal back in its own words.
const api = vi.hoisted(() => ({ apiPost: vi.fn(), apiPatch: vi.fn() }));
const session = vi.hoisted(() => ({ requireStaff: vi.fn() }));
vi.mock("@/lib/api", () => api);
vi.mock("@/lib/session", () => session);

import { createPersonAction, promotePersonAction, updatePersonAction } from "../actions";

beforeEach(() => {
  session.requireStaff.mockResolvedValue({ id: "staff-1", role: "COORDINATOR" });
});

const good = { name: "Asha Rao", email: "asha@example.com", phone: "9876543210", regionId: "r1", role: "TRAINEE" };

describe("createPersonAction", () => {
  it("sends the details to the API and returns the account with its temporary password", async () => {
    api.apiPost.mockResolvedValue({ user: { id: "u1" }, temporaryPassword: "Abcdefgh2345" });
    const result = await createPersonAction(good);
    expect(api.apiPost).toHaveBeenCalledWith("/users", good);
    expect(result).toEqual({ ok: true, data: { user: { id: "u1" }, temporaryPassword: "Abcdefgh2345" } });
  });

  it("sends an empty region as null (a coordinator without one)", async () => {
    api.apiPost.mockResolvedValue({});
    await createPersonAction({ ...good, role: "COORDINATOR", regionId: "" });
    expect(api.apiPost).toHaveBeenCalledWith("/users", { ...good, role: "COORDINATOR", regionId: null });
  });

  it("checks who is asking first – a signed-out caller never reaches the API", async () => {
    session.requireStaff.mockRejectedValue(new Error("NEXT_REDIRECT"));
    await expect(createPersonAction(good)).rejects.toThrow("NEXT_REDIRECT");
    expect(api.apiPost).not.toHaveBeenCalled();
  });

  it("checks the input and never passes bad data on", async () => {
    for (const bad of [null, "text", {}, { ...good, role: "ADMIN" }, { ...good, regionId: "" }, { ...good, name: 5 }]) {
      const result = await createPersonAction(bad);
      expect(result.ok, JSON.stringify(bad)).toBe(false);
    }
    expect(api.apiPost).not.toHaveBeenCalled();
  });

  it("answers a missing region with a message on the region field", async () => {
    const result = await createPersonAction({ ...good, regionId: "" });
    expect(result).toMatchObject({ ok: false, error: { code: "VALIDATION_ERROR", fields: { regionId: "Choose a region." } } });
  });

  it("passes the API's refusal on in its own words, including which field", async () => {
    api.apiPost.mockRejectedValue(new ApiError(400, "VALIDATION_ERROR", "Please check the highlighted details.", { fields: { email: "An account with this email already exists." } }));
    expect(await createPersonAction(good)).toEqual({
      ok: false,
      error: { code: "VALIDATION_ERROR", message: "Please check the highlighted details.", fields: { email: "An account with this email already exists." } },
    });
  });
});

describe("updatePersonAction", () => {
  it("sends only what was given, to the right person", async () => {
    api.apiPatch.mockResolvedValue({ id: "u1" });
    await updatePersonAction("u1", { isActive: false });
    expect(api.apiPatch).toHaveBeenCalledWith("/users/u1", { isActive: false });
  });

  it("sends an emptied region as null and keeps the rest", async () => {
    api.apiPatch.mockResolvedValue({});
    await updatePersonAction("u1", { name: "New Name", regionId: "" });
    expect(api.apiPatch).toHaveBeenCalledWith("/users/u1", { name: "New Name", regionId: null });
  });

  it("makes the id safe for the address", async () => {
    api.apiPatch.mockResolvedValue({});
    await updatePersonAction("a/b?c", { isActive: true });
    expect(api.apiPatch).toHaveBeenCalledWith("/users/a%2Fb%3Fc", { isActive: true });
  });

  it("accepts only the roles the form offers – never ADMIN or TECHNICIAN – before the API is called", async () => {
    api.apiPatch.mockResolvedValue({});
    for (const role of ["CLIENT", "TRAINEE", "COORDINATOR"]) {
      expect((await updatePersonAction("u1", { role })).ok, role).toBe(true);
    }
    api.apiPatch.mockClear();
    for (const role of ["ADMIN", "TECHNICIAN", "ROOT"]) {
      expect((await updatePersonAction("u1", { role })).ok, role).toBe(false);
    }
    expect(api.apiPatch).not.toHaveBeenCalled();
  });

  it("refuses an empty id, an empty change and a mistyped one before the API is called", async () => {
    expect((await updatePersonAction("", { isActive: true })).ok).toBe(false);
    expect((await updatePersonAction("u1", {})).ok).toBe(false);
    expect((await updatePersonAction("u1", { isActive: "yes" })).ok).toBe(false);
    expect(api.apiPatch).not.toHaveBeenCalled();
  });

  it("shows the API's 'still leads a service' message as it is", async () => {
    api.apiPatch.mockRejectedValue(new ApiError(409, "HAS_ACTIVE_SERVICES", "Asha leads 1 service that isn't finished yet. Give it to someone else first."));
    expect(await updatePersonAction("u1", { isActive: false })).toMatchObject({ ok: false, error: { code: "HAS_ACTIVE_SERVICES" } });
  });
});

describe("promotePersonAction", () => {
  it("asks the API to promote, and hands back the reasons when the trainee isn't ready", async () => {
    api.apiPost.mockRejectedValue(
      new ApiError(422, "NOT_ELIGIBLE_FOR_PROMOTION", "This trainee isn't ready to be promoted yet.", { reasons: ["Complete all trainings (1 of 2 done)."] }),
    );
    const result = await promotePersonAction("u1");
    expect(api.apiPost).toHaveBeenCalledWith("/users/u1/promote");
    expect(result).toMatchObject({ ok: false, error: { code: "NOT_ELIGIBLE_FOR_PROMOTION", reasons: ["Complete all trainings (1 of 2 done)."] } });
  });

  it("works for an eligible trainee, and checks the id", async () => {
    api.apiPost.mockResolvedValue({ id: "u1", role: "TECHNICIAN" });
    expect(await promotePersonAction("u1")).toEqual({ ok: true, data: { id: "u1", role: "TECHNICIAN" } });
    expect((await promotePersonAction(undefined)).ok).toBe(false);
  });
});
