import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api-error";

const api = vi.hoisted(() => ({ apiPost: vi.fn(), apiPatch: vi.fn() }));
const session = vi.hoisted(() => ({ requireAdmin: vi.fn() }));
const meta = vi.hoisted(() => ({ refreshMeta: vi.fn() }));
vi.mock("@/lib/api", () => api);
vi.mock("@/lib/session", () => session);
vi.mock("@/lib/meta", () => meta);

import { createRegionAction, renameRegionAction, switchRegionAction } from "../actions";
import { apiFiltersFor, apiQueryFor, isFiltered, linkParams, parseRegionsQuery } from "../query";
import { regionNameSchema, tidyRegionName } from "../schemas";
import { SWITCH_OFF_MEANS, openServicesInWords, peopleInWords, regionStatus } from "../words";

beforeEach(() => {
  vi.resetAllMocks();
  session.requireAdmin.mockResolvedValue({ id: "admin-1", role: "ADMIN" });
});

const region = { id: "r1", name: "North", isActive: true, peopleCount: 2, openServiceCount: 1, createdAt: "", updatedAt: "" };
const LAST_ONE = "Keep at least one region switched on – clients need one to book.";

describe("regionNameSchema", () => {
  it("tidies the name as the API does: ends trimmed, one space between words", () => {
    expect(tidyRegionName("  North \t  Hills ")).toBe("North Hills");
    expect(regionNameSchema.parse({ name: "  North   Hills " })).toEqual({ name: "North Hills" });
  });

  it("keeps it between 2 and 60 characters, counted after tidying", () => {
    const message = (name: unknown) => regionNameSchema.safeParse({ name }).error?.issues[0]?.message;
    expect(message("  A ")).toBe("Enter a name of at least 2 characters.");
    expect(message("x".repeat(61))).toBe("Use 60 characters or fewer.");
    expect(message(undefined)).toBe("Enter a name for the region.");
    expect(regionNameSchema.safeParse({ name: ` ${"x".repeat(60)} ` }).success).toBe(true);
  });
});

describe("the regions list's address", () => {
  it("reads the status and search, and drops what it can't read", () => {
    expect(parseRegionsQuery({ show: "off", q: " hill ", cursor: "c1", tab: "regions" })).toEqual({ show: "off", q: "hill", cursor: "c1" });
    expect(parseRegionsQuery({ show: "sometimes", q: "   ", cursor: "x".repeat(301) })).toEqual({ show: "all", q: undefined, cursor: undefined });
    expect(parseRegionsQuery({ show: ["on", "off"] }).show).toBe("on");
  });

  it("turns it into the API's filters and a page query", () => {
    expect(apiFiltersFor(parseRegionsQuery({}))).toEqual({ isActive: undefined, q: undefined });
    expect(apiFiltersFor(parseRegionsQuery({ show: "on" }))).toEqual({ isActive: true, q: undefined });
    expect(apiQueryFor(parseRegionsQuery({ show: "off", q: "hill", cursor: "c1" }), 20)).toEqual({ isActive: false, q: "hill", cursor: "c1", limit: 20 });
  });

  it("knows when a filter is on, and keeps only non-default values in links", () => {
    expect(isFiltered(parseRegionsQuery({}))).toBe(false);
    expect(isFiltered(parseRegionsQuery({ q: "n" }))).toBe(true);
    expect(isFiltered(parseRegionsQuery({ show: "off" }))).toBe(true);
    expect(linkParams(parseRegionsQuery({ show: "all", q: "n", cursor: "c" }))).toEqual({ show: null, q: "n" });
  });
});

describe("regions in words", () => {
  it("says the status in words, with a tone", () => {
    expect(regionStatus(true)).toEqual({ label: "Switched on", tone: "active" });
    expect(regionStatus(false)).toEqual({ label: "Switched off", tone: "paused" });
  });

  it("counts people and open services in plain words", () => {
    expect([0, 1, 12].map(peopleInWords)).toEqual(["No one", "1 person", "12 people"]);
    expect([0, 1, 3].map(openServicesInWords)).toEqual(["None", "1 service", "3 services"]);
  });

  it("says what switching off means", () => {
    expect(SWITCH_OFF_MEANS).toBe("Clients can't choose it for new bookings. Its people and services stay as they are.");
  });
});

describe("createRegionAction", () => {
  it("sends the tidied name as an administrator, and refreshes the cached region list", async () => {
    api.apiPost.mockResolvedValue(region);
    const result = await createRegionAction({ name: "  North  " });
    expect(api.apiPost).toHaveBeenCalledWith("/regions", { name: "North" });
    expect(result).toEqual({ ok: true, data: region });
    expect(meta.refreshMeta).toHaveBeenCalledTimes(1);
  });

  it("puts a taken name on the field, and leaves the cache alone", async () => {
    api.apiPost.mockRejectedValue(new ApiError(400, "VALIDATION_ERROR", "Please check the highlighted details.", { fields: { name: "A region with this name already exists." } }));
    const result = await createRegionAction({ name: "north" });
    expect(result).toMatchObject({ ok: false, error: { fields: { name: "A region with this name already exists." } } });
    expect(meta.refreshMeta).not.toHaveBeenCalled();
  });

  it("stops bad input before the API, and never reaches it for someone who isn't an administrator", async () => {
    expect(await createRegionAction({ name: "x" })).toMatchObject({ ok: false, error: { fields: { name: "Enter a name of at least 2 characters." } } });
    session.requireAdmin.mockRejectedValue(new Error("NEXT_REDIRECT"));
    await expect(createRegionAction({ name: "Hills" })).rejects.toThrow("NEXT_REDIRECT");
    expect(api.apiPost).not.toHaveBeenCalled();
  });
});

describe("renameRegionAction", () => {
  it("patches the name only, with the id made safe for the address", async () => {
    api.apiPatch.mockResolvedValue({ ...region, name: "North Hills" });
    expect((await renameRegionAction("r 1", { name: "North  Hills" })).ok).toBe(true);
    expect(api.apiPatch).toHaveBeenCalledWith("/regions/r%201", { name: "North Hills" });
    expect(meta.refreshMeta).toHaveBeenCalledTimes(1);
  });

  it("refuses an empty id or name", async () => {
    expect((await renameRegionAction("", { name: "Hills" })).ok).toBe(false);
    expect((await renameRegionAction("r1", { name: "" })).ok).toBe(false);
    expect(api.apiPatch).not.toHaveBeenCalled();
  });
});

describe("switchRegionAction", () => {
  it("switches a region off or on and refreshes the cached region list", async () => {
    api.apiPatch.mockResolvedValue({ ...region, isActive: false });
    expect((await switchRegionAction("r1", false)).ok).toBe(true);
    expect(api.apiPatch).toHaveBeenCalledWith("/regions/r1", { isActive: false });
    api.apiPatch.mockResolvedValue(region);
    await switchRegionAction("r1", true);
    expect(api.apiPatch).toHaveBeenLastCalledWith("/regions/r1", { isActive: true });
    expect(meta.refreshMeta).toHaveBeenCalledTimes(2);
  });

  it("shows the API's reason for refusing the last region as the dialog's message", async () => {
    api.apiPatch.mockRejectedValue(new ApiError(400, "VALIDATION_ERROR", "Please check the highlighted details.", { fields: { isActive: LAST_ONE } }));
    const result = await switchRegionAction("r1", false);
    expect(result).toEqual({ ok: false, error: { code: "VALIDATION_ERROR", message: LAST_ONE, fields: { isActive: LAST_ONE } } });
    expect(meta.refreshMeta).not.toHaveBeenCalled();
  });

  it("passes other refusals on as they are", async () => {
    api.apiPatch.mockRejectedValue(new ApiError(404, "NOT_FOUND", "We couldn't find that region.", {}));
    expect(await switchRegionAction("r1", false)).toMatchObject({ ok: false, error: { code: "NOT_FOUND", message: "We couldn't find that region." } });
  });

  it("only takes true or false", async () => {
    expect((await switchRegionAction("r1", "off")).ok).toBe(false);
    expect(api.apiPatch).not.toHaveBeenCalled();
  });
});
