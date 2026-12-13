import { describe, expect, it, vi } from "vitest";
import type { Role } from "@/types/api";
import { exportRequestFor, isDownloadList, type DownloadListKey } from "../lists";
import { META } from "./meta-fixture";

const context = (viewer: Role = "COORDINATOR") => ({ viewer, meta: vi.fn(async () => META) });

const ask = (list: DownloadListKey, params: Record<string, string | string[]>, viewer?: Role) =>
  exportRequestFor(list, params, context(viewer));

describe("which lists can be downloaded", () => {
  it("knows the seven staff lists and nothing else – payouts are a view of the payments page", () => {
    for (const key of ["services", "payments", "people", "training", "requests", "activity", "regions"]) expect(isDownloadList(key), key).toBe(true);
    for (const key of ["payouts", "coordinators", "toString", "__proto__", "constructor", ""]) expect(isDownloadList(key), key).toBe(false);
  });
});

describe("services", () => {
  it("asks for what the page shows – its tab and filters – but not the page it is on", async () => {
    const used = context();
    const request = await exportRequestFor(
      "services",
      { tab: "completed", q: "Demo", region: "reg_1", technician: "tech_1", sample: "sample", from: "2026-12-01", to: "2026-12-10", cursor: "abc" },
      used,
    );
    expect(request).toEqual({
      type: "services",
      filters: {
        scope: "past",
        status: "COMPLETED",
        q: "Demo",
        regionId: "reg_1",
        technicianId: "tech_1",
        isSample: true,
        from: "2026-11-30T18:30:00.000Z",
        to: "2026-12-10T18:29:59.999Z",
      },
    });
    expect(request.filters).not.toHaveProperty("cursor");
    expect(used.meta).not.toHaveBeenCalled(); // the services page reads nothing from GET /api/meta
  });

  it("drops what it can't read, as the page does, and falls back to upcoming services", async () => {
    expect(await ask("services", { tab: "someday", sample: "maybe", from: "2026-02-31", format: "pdf", bogus: "1" })).toEqual({
      type: "services",
      filters: { scope: "upcoming" },
    });
  });
});

describe("payments", () => {
  it("asks for client payments by default, with their filters", async () => {
    expect(await ask("payments", { status: "PAID", method: "CASH", q: "SAH-000012", from: "2026-12-10" })).toEqual({
      type: "payments",
      filters: { status: "PAID", method: "CASH", q: "SAH-000012", from: "2026-12-09T18:30:00.000Z" },
    });
  });

  it("lets the page's view pick the payouts, dropping the filter payouts don't have", async () => {
    const request = await ask("payments", { view: "payouts", status: "PENDING", method: "CASH" });
    expect(request).toEqual({ type: "payouts", filters: { status: "PENDING", requestType: undefined } });
    expect(request.filters).not.toHaveProperty("method");
  });

  it("drops a status or method GET /api/meta doesn't list (an old bookmark)", async () => {
    expect(await ask("payments", { status: "LOST", method: "CHEQUE" })).toEqual({ type: "payments", filters: {} });
  });
});

describe("people", () => {
  it("asks for the tab's role with the search, region and account filter", async () => {
    expect(await ask("people", { tab: "clients", q: " asha ", region: "r1", status: "off" }, "ADMIN")).toEqual({
      type: "people",
      filters: { role: "CLIENT", q: "asha", regionId: "r1", isActive: false },
    });
    expect(await ask("people", {}, "ADMIN")).toEqual({ type: "people", filters: { role: "TECHNICIAN" } });
  });

  it("gives each viewer the tabs the page gives them: coordinators are an administrator's list only", async () => {
    expect((await ask("people", { tab: "coordinators" }, "ADMIN")).filters).toMatchObject({ role: "COORDINATOR" });
    expect((await ask("people", { tab: "coordinators" }, "COORDINATOR")).filters).toMatchObject({ role: "TECHNICIAN" });
  });
});

describe("training", () => {
  it("asks for the switched-on or switched-off trainings, or all of them", async () => {
    expect(await ask("training", { show: "on" })).toEqual({ type: "training", filters: { isActive: true } });
    expect(await ask("training", { show: "off" })).toEqual({ type: "training", filters: { isActive: false } });
    expect(await ask("training", { show: "sometimes", cursor: "c1" })).toEqual({ type: "training", filters: {} });
  });
});

describe("requests", () => {
  it("asks for the tab's status and the kind of request", async () => {
    expect(await ask("requests", {})).toEqual({ type: "requests", filters: { status: "PENDING" } });
    expect(await ask("requests", { tab: "declined", type: "CANCEL" })).toEqual({ type: "requests", filters: { status: "DECLINED", requestType: "CANCEL" } });
    expect(await ask("requests", { tab: "all", type: "REFUND" })).toEqual({ type: "requests", filters: { status: undefined, requestType: undefined } });
  });
});

describe("activity", () => {
  it("asks for the kind, area, record, person and days the log is narrowed to", async () => {
    expect(
      await ask("activity", { action: "auth.login", entityType: "Service", entityId: "svc_1", actorId: "user_1", from: "2026-12-10", to: "2026-12-10" }),
    ).toEqual({
      type: "activity",
      filters: {
        action: "auth.login",
        entityType: "Service",
        entityId: "svc_1",
        actorId: "user_1",
        from: "2026-12-09T18:30:00.000Z",
        to: "2026-12-10T18:29:59.999Z",
      },
    });
  });

  it("drops a kind or area GET /api/meta doesn't list", async () => {
    expect(await ask("activity", { action: "service.teleport", entityType: "Spaceship" })).toEqual({ type: "activity", filters: {} });
  });
});

describe("regions (Settings)", () => {
  it("asks for the switched-on or switched-off regions and the search, but not the page", async () => {
    expect(await ask("regions", { show: "off", q: " hill ", cursor: "c1" }, "ADMIN")).toEqual({ type: "regions", filters: { isActive: false, q: "hill" } });
    expect(await ask("regions", { show: "on" }, "ADMIN")).toEqual({ type: "regions", filters: { isActive: true, q: undefined } });
    expect(await ask("regions", { show: "sometimes", q: "" }, "ADMIN")).toEqual({ type: "regions", filters: { isActive: undefined, q: undefined } });
  });

  it("lets Settings → Coordinators download the coordinators through the people list, with its search and account filter", async () => {
    expect(await ask("people", { tab: "coordinators", q: "demo", status: "active", show: "off" }, "ADMIN")).toEqual({
      type: "people",
      filters: { role: "COORDINATOR", q: "demo", regionId: undefined, isActive: true },
    });
  });
});
