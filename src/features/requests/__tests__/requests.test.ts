import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api-error";

const api = vi.hoisted(() => ({ apiPost: vi.fn() }));
const session = vi.hoisted(() => ({ requireStaff: vi.fn() }));
vi.mock("@/lib/api", () => api);
vi.mock("@/lib/session", () => session);

import { approveRequestAction, declineRequestAction } from "../actions";
import { REQUEST_TABS, apiQueryFor, listParams, parseRequestsQuery } from "../query";
import { withoutEmptyNote } from "../schemas";

const meta = { requestTypes: [{ value: "HOLD", label: "Pause" }, { value: "CANCEL", label: "Cancel" }, { value: "CO_TECH", label: "Co-technician" }] };

beforeEach(() => {
  session.requireStaff.mockResolvedValue({ id: "staff-1", role: "COORDINATOR" });
});

describe("requests queue address", () => {
  it("opens on the waiting requests", () => {
    expect(parseRequestsQuery({}, meta)).toEqual({ tab: "waiting", type: undefined, cursor: undefined });
    expect(apiQueryFor(parseRequestsQuery({}, meta), 20)).toEqual({ status: "PENDING", type: undefined, cursor: undefined, limit: 20 });
  });

  it("drops a kind of request the API doesn't have (an old bookmark), and a tab it doesn't know", () => {
    expect(parseRequestsQuery({ tab: "later", type: "REFUND" }, meta)).toMatchObject({ tab: "waiting", type: undefined });
  });

  it("maps every tab to a status, except All", () => {
    expect(apiQueryFor(parseRequestsQuery({ tab: "declined", type: "CANCEL" }, meta), 20)).toMatchObject({ status: "DECLINED", type: "CANCEL" });
    expect(apiQueryFor(parseRequestsQuery({ tab: "all" }, meta), 20).status).toBeUndefined();
    expect(REQUEST_TABS.filter((tab) => !("status" in tab)).map((tab) => tab.key)).toEqual(["all"]);
    expect(listParams(parseRequestsQuery({ tab: "waiting", type: "HOLD", cursor: "c1" }, meta))).toEqual({ tab: null, type: "HOLD" });
  });
});

describe("answering a request", () => {
  it("approves a co-technician request with the person to add", async () => {
    api.apiPost.mockResolvedValue({ request: { id: "q1" }, service: { id: "s1" } });
    const result = await approveRequestAction("q1", { userId: "t2" });
    expect(api.apiPost).toHaveBeenCalledWith("/requests/q1/approve", { userId: "t2" });
    expect(result.ok).toBe(true);
  });

  it("sends a note only when there is one", async () => {
    api.apiPost.mockResolvedValue({});
    await declineRequestAction("q1", { note: "  " });
    expect(api.apiPost).toHaveBeenLastCalledWith("/requests/q1/decline", {});
    await declineRequestAction("q1", { note: " Not this week " });
    expect(api.apiPost).toHaveBeenLastCalledWith("/requests/q1/decline", { note: "Not this week" });
    await approveRequestAction("q1", undefined);
    expect(api.apiPost).toHaveBeenLastCalledWith("/requests/q1/approve", {});
  });

  it("refuses a note that is too long before calling the API", async () => {
    expect(await declineRequestAction("q1", { note: "x".repeat(301) })).toMatchObject({ ok: false, error: { fields: { note: "Use 300 characters or fewer." } } });
    expect(api.apiPost).not.toHaveBeenCalled();
  });

  it("passes the API's answer on – for example a request that was already answered", async () => {
    api.apiPost.mockRejectedValue(new ApiError(409, "INVALID_STATUS", "This request has already been answered."));
    expect(await approveRequestAction("q1", {})).toEqual({ ok: false, error: { code: "INVALID_STATUS", message: "This request has already been answered." } });
  });

  it("leaves out an empty note in one place", () => {
    expect(withoutEmptyNote({ note: "", userId: "t1" })).toEqual({ userId: "t1" });
    expect(withoutEmptyNote({ note: "ok" })).toEqual({ note: "ok" });
  });
});
