import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api-error";

// The services server actions are public doors: they check who is asking and what was sent, call the right endpoint,
// and pass the API's refusal back in its own words.
const api = vi.hoisted(() => ({ apiGet: vi.fn(), apiPost: vi.fn(), apiPatch: vi.fn(), apiDelete: vi.fn() }));
const session = vi.hoisted(() => ({ requireStaff: vi.fn() }));
vi.mock("@/lib/api", () => api);
vi.mock("@/lib/session", () => session);

import {
  addCoTechAction,
  assignAction,
  availablePeopleAction,
  cancelServiceAction,
  changeTimesAction,
  createServiceAction,
  quoteServiceAction,
  removeCoTechAction,
  searchClientsAction,
  unassignAction,
} from "../actions";

beforeEach(() => {
  session.requireStaff.mockResolvedValue({ id: "staff-1", role: "COORDINATOR" });
});

const booking = {
  clientId: "c1",
  type: "HOUSEHOLD",
  regionId: "r1",
  address: "12 Lake Road",
  lat: "11.0168",
  lng: "76.9558",
  priority: "MEDIUM",
  careNotes: "Keys with the neighbour.",
  paymentMode: "PAY_AFTER",
  serviceDate: "2026-12-11",
  startTime: "09:00",
  endTime: "11:00",
  overnight: false,
  isSample: false,
  extensionApproved: false,
};

describe("createServiceAction", () => {
  it("books with clean values and answers with the new service's id and code", async () => {
    api.apiPost.mockResolvedValue({ id: "s1", code: "SAH-000123", status: "UNASSIGNED" });
    const result = await createServiceAction(booking);
    expect(api.apiPost).toHaveBeenCalledWith("/services", { ...booking, lat: 11.0168, lng: 76.9558 });
    expect(result).toEqual({ ok: true, data: { id: "s1", code: "SAH-000123" } });
  });

  it("never passes bad input on, and says which field is wrong", async () => {
    const result = await createServiceAction({ ...booking, lat: "" });
    expect(result).toMatchObject({ ok: false, error: { code: "VALIDATION_ERROR", fields: { lat: "Choose the place on the map." } } });
    for (const bad of [null, "text", {}, { ...booking, overnight: "yes" }]) expect((await createServiceAction(bad)).ok).toBe(false);
    expect(api.apiPost).not.toHaveBeenCalled();
  });

  it("passes a booking-rule refusal on with its field messages", async () => {
    api.apiPost.mockRejectedValue(
      new ApiError(422, "OUTSIDE_WINDOW", "Bookings are between 06:00 and 22:00.", { fields: { startTime: "Bookings are between 06:00 and 22:00." } }),
    );
    expect(await createServiceAction(booking)).toEqual({
      ok: false,
      error: { code: "OUTSIDE_WINDOW", message: "Bookings are between 06:00 and 22:00.", fields: { startTime: "Bookings are between 06:00 and 22:00." } },
    });
  });

  it("checks who is asking first – a signed-out caller never reaches the API", async () => {
    session.requireStaff.mockRejectedValue(new Error("NEXT_REDIRECT"));
    await expect(createServiceAction(booking)).rejects.toThrow("NEXT_REDIRECT");
    expect(api.apiPost).not.toHaveBeenCalled();
  });
});

describe("the other service actions", () => {
  it("asks for a price with only what the price depends on", async () => {
    api.apiPost.mockResolvedValue({ ok: true });
    await quoteServiceAction({ type: "HOUSEHOLD", serviceDate: "2026-12-11", startTime: "09:00", endTime: "11:00", overnight: false, extensionApproved: false, clientId: "ignored" });
    expect(api.apiPost).toHaveBeenCalledWith("/services/quote", { type: "HOUSEHOLD", serviceDate: "2026-12-11", startTime: "09:00", endTime: "11:00", overnight: false, extensionApproved: false });
  });

  it("searches active clients only, and sends no empty search", async () => {
    api.apiGet.mockResolvedValue({ items: [{ id: "c1", name: "Demo Client", email: "c@x.in", phone: "+91", role: "CLIENT", isActive: true }], nextCursor: null });
    expect(await searchClientsAction("  demo ")).toEqual({ ok: true, data: [{ id: "c1", name: "Demo Client", email: "c@x.in", phone: "+91" }] });
    expect(api.apiGet).toHaveBeenLastCalledWith("/users", { role: "CLIENT", isActive: true, q: "demo", limit: 8 });
    await searchClientsAction("");
    expect(api.apiGet).toHaveBeenLastCalledWith("/users", { role: "CLIENT", isActive: true, q: undefined, limit: 8 });
  });

  it("asks who is free for an exact time", async () => {
    api.apiGet.mockResolvedValue({ items: [{ id: "t1" }], nextCursor: null });
    const slot = { startAt: "2026-12-11T03:30:00.000Z", endAt: "2026-12-11T05:30:00.000Z", regionId: "r1", role: "TECHNICIAN" };
    expect(await availablePeopleAction(slot)).toEqual({ ok: true, data: [{ id: "t1" }] });
    expect(api.apiGet).toHaveBeenCalledWith("/technicians/available", slot);
    expect((await availablePeopleAction({ ...slot, startAt: "tomorrow" })).ok).toBe(false);
  });

  it("assigns, unassigns and changes co-technicians on the right addresses", async () => {
    api.apiPost.mockResolvedValue({});
    api.apiDelete.mockResolvedValue({});
    await assignAction("s/1", "t1");
    expect(api.apiPost).toHaveBeenLastCalledWith("/services/s%2F1/assign", { userId: "t1" });
    await unassignAction("s1");
    expect(api.apiPost).toHaveBeenLastCalledWith("/services/s1/unassign", {});
    await addCoTechAction("s1", "t2");
    expect(api.apiPost).toHaveBeenLastCalledWith("/services/s1/co-techs", { userId: "t2" });
    await removeCoTechAction("s1", "t2");
    expect(api.apiDelete).toHaveBeenLastCalledWith("/services/s1/co-techs/t2");
    expect((await assignAction("s1", "")).ok).toBe(false);
  });

  it("changes times with PATCH and the overnight switch always sent", async () => {
    api.apiPatch.mockResolvedValue({});
    const times = { serviceDate: "2026-12-11", startTime: "10:00", endTime: "15:00", overnight: false, extensionApproved: true };
    await changeTimesAction("s1", times);
    expect(api.apiPatch).toHaveBeenCalledWith("/services/s1/times", times);
    expect((await changeTimesAction("s1", { ...times, overnight: undefined })).ok).toBe(false);
  });

  it("cancels with the reason, leaving out an empty note", async () => {
    api.apiPost.mockResolvedValue({});
    await cancelServiceAction("s1", { cancelReason: "CHANGE_OF_PLANS", cancelNote: "   " });
    expect(api.apiPost).toHaveBeenLastCalledWith("/services/s1/cancel", { cancelReason: "CHANGE_OF_PLANS" });
    await cancelServiceAction("s1", { cancelReason: "OTHER", cancelNote: " Family visiting " });
    expect(api.apiPost).toHaveBeenLastCalledWith("/services/s1/cancel", { cancelReason: "OTHER", cancelNote: "Family visiting" });
  });
});
