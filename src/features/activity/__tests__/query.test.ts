import { describe, expect, it } from "vitest";
import type { AuditItem } from "@/types/api";
import { apiQueryFor, isFiltered, linkedFilters, listParams, parseActivityQuery } from "../query";

const meta = {
  auditActions: [
    { value: "service.assign", label: "Technician assigned" },
    { value: "auth.login", label: "Signed in" },
  ],
  auditEntityTypes: [
    { value: "Service", label: "Services" },
    { value: "User", label: "People and sign-ins" },
  ],
};

const parse = (params: Record<string, string | string[] | undefined>) => parseActivityQuery(params, meta);

const row = (overrides: Partial<AuditItem> = {}): AuditItem => ({
  id: "audit_1",
  createdAt: "2026-12-10T04:30:00.000Z",
  action: "service.assign",
  entityType: "Service",
  entityId: "svc_1",
  actor: { id: "user_coord", name: "Demo Coordinator", role: "COORDINATOR" },
  description: "Demo Coordinator assigned SAH-000012 to Demo Technician",
  service: { id: "svc_1", code: "SAH-000012" },
  person: { id: "user_tech", name: "Demo Technician" },
  ...overrides,
});

describe("parseActivityQuery", () => {
  it("reads every filter the API has", () => {
    const query = parse({
      action: "service.assign",
      entityType: "Service",
      entityId: "svc_1",
      actorId: "user_coord",
      from: "2026-12-01",
      to: "2026-12-10",
      cursor: "abc",
    });
    expect(query).toEqual({
      action: "service.assign",
      entityType: "Service",
      entityId: "svc_1",
      actorId: "user_coord",
      from: "2026-12-01",
      to: "2026-12-10",
      cursor: "abc",
    });
    expect(isFiltered(query)).toBe(true);
  });

  it("drops kinds and areas the API doesn't list, and dates that don't exist", () => {
    const query = parse({ action: "service.teleport", entityType: "Spaceship", from: "2026-02-31" });
    expect(query.action).toBeUndefined();
    expect(query.entityType).toBeUndefined();
    expect(query.from).toBeUndefined();
    expect(isFiltered(query)).toBe(false);
  });
});

describe("apiQueryFor and listParams", () => {
  it("turns days in India into the API's instants and keeps the page", () => {
    const query = parse({ action: "auth.login", from: "2026-12-10", to: "2026-12-10", cursor: "abc" });
    expect(apiQueryFor(query, 25)).toEqual({
      action: "auth.login",
      entityType: undefined,
      entityId: undefined,
      actorId: undefined,
      from: "2026-12-09T18:30:00.000Z",
      to: "2026-12-10T18:29:59.999Z",
      cursor: "abc",
      limit: 25,
    });
  });

  it("leaves the page out of links that keep the filters", () => {
    expect(listParams(parse({ actorId: "user_coord", cursor: "abc" }))).not.toHaveProperty("cursor");
  });
});

describe("linkedFilters", () => {
  it("names the person and the service the list is narrowed to, from the rows", () => {
    const query = parse({ actorId: "user_coord", entityType: "Service", entityId: "svc_1" });
    expect(linkedFilters(query, [row()])).toEqual([
      { text: "Only what Demo Coordinator did", clearLabel: "Show everyone's", clearHref: "/activity?entityType=Service&entityId=svc_1" },
      { text: "Only SAH-000012", clearLabel: "Show all", clearHref: "/activity?entityType=Service&actorId=user_coord" },
    ]);
  });

  it("still says so when no row gives a name", () => {
    const query = parse({ actorId: "user_x", entityId: "svc_x" });
    expect(linkedFilters(query, []).map((filter) => filter.text)).toEqual(["Only what one person did", "Only one record"]);
  });

  it("adds nothing for filters the form already shows", () => {
    expect(linkedFilters(parse({ action: "auth.login" }), [row()])).toEqual([]);
  });
});
