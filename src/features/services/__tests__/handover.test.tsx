// @vitest-environment jsdom
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const actions = vi.hoisted(() => ({
  availablePeopleAction: vi.fn(),
  assignAction: vi.fn(),
  unassignAction: vi.fn(),
  addCoTechAction: vi.fn(),
  removeCoTechAction: vi.fn(),
}));
vi.mock("../actions", () => actions);
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn() } }));

import type { ServiceDetail } from "@/types/api";
import { handoverSlot, isHandoverStatus } from "../assignment";
import { AssignmentPanel } from "../components/assignment-panel";

const meta = { regions: [{ id: "r1", name: "Coimbatore", isActive: true }], roles: [{ value: "TECHNICIAN", label: "Technician" }] };
const base = {
  id: "s1",
  code: "SAH-000012",
  status: "IN_PROGRESS",
  isSample: false,
  startAt: "2026-12-10T05:00:00.000Z",
  endAt: "2026-12-10T09:00:00.000Z",
  region: { id: "r1", name: "Coimbatore" },
  primary: { id: "t1", name: "Asha", phone: "+919800000000", assignedAt: "2026-12-01T05:00:00.000Z" },
  coTechs: [],
  allowedActions: ["assign", "add-co-tech", "change-times", "cancel"],
} as unknown as Pick<ServiceDetail, "id" | "code" | "status" | "isSample" | "startAt" | "endAt" | "region" | "primary" | "coTechs" | "allowedActions">;

beforeEach(() => {
  actions.availablePeopleAction.mockResolvedValue({ ok: true, data: { people: [{ id: "t2", name: "Ravi", role: "TECHNICIAN", regionId: "r1", available: true, reason: null }], truncated: false } });
  actions.assignAction.mockResolvedValue({ ok: true, data: {} });
});
afterEach(cleanup);

describe("the handover time", () => {
  it("is 'from now until the end' while the visit is running, and the service's own time otherwise", () => {
    const slot = { startAt: "2026-12-10T05:00:00.000Z", endAt: "2026-12-10T09:00:00.000Z", regionId: "r1" };
    expect(handoverSlot(slot, new Date("2026-12-10T06:30:00.000Z"))).toEqual({ ...slot, startAt: "2026-12-10T06:30:00.000Z" });
    expect(handoverSlot(slot, new Date("2026-12-10T04:00:00.000Z"))).toBe(slot);
    expect(handoverSlot(slot, new Date("2026-12-10T09:30:00.000Z"))).toBe(slot);
  });

  it("applies to running and held visits only", () => {
    expect(["IN_PROGRESS", "ON_HOLD"].every((s) => isHandoverStatus(s as ServiceDetail["status"]))).toBe(true);
    expect(["UNASSIGNED", "ASSIGNED", "COMPLETED", "CANCELLED"].some((s) => isHandoverStatus(s as ServiceDetail["status"]))).toBe(false);
  });
});

describe("AssignmentPanel", () => {
  it("offers 'Hand over to another technician' while the visit is running, with a line about the checklists", async () => {
    const hour = 60 * 60 * 1000;
    const running = { ...base, startAt: new Date(Date.now() - hour).toISOString(), endAt: new Date(Date.now() + 3 * hour).toISOString() };
    render(<AssignmentPanel service={running} meta={meta} />);
    expect(screen.queryByRole("button", { name: "Change the technician" })).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: "Hand over to another technician" }));
    expect(await screen.findByText(/checklists saved so far are kept/i)).toBeTruthy();
    // People are asked for from now on, not from the original start.
    await waitFor(() => expect(actions.availablePeopleAction).toHaveBeenCalled());
    const asked = actions.availablePeopleAction.mock.calls[0]?.[0] as { startAt: string; endAt: string };
    expect(Date.parse(asked.startAt)).toBeGreaterThan(Date.now() - 30 * 60 * 1000);
  });

  it("hands over to the person chosen", async () => {
    render(<AssignmentPanel service={{ ...base, status: "ON_HOLD" }} meta={meta} />);
    await userEvent.click(screen.getByRole("button", { name: "Hand over to another technician" }));
    await userEvent.click(await screen.findByRole("radio", { name: /Ravi/ }));
    await userEvent.click(screen.getByRole("button", { name: "Hand over to Ravi" }));
    await waitFor(() => expect(actions.assignAction).toHaveBeenCalledWith("s1", "t2"));
  });

  it("keeps 'Change the technician' before the visit begins", () => {
    render(<AssignmentPanel service={{ ...base, status: "ASSIGNED" }} meta={meta} />);
    expect(screen.getByRole("button", { name: "Change the technician" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: /hand over/i })).toBeNull();
  });

  it("offers no button at all when the API doesn't allow assigning", () => {
    render(<AssignmentPanel service={{ ...base, allowedActions: ["cancel"] }} meta={meta} />);
    expect(screen.queryByRole("button", { name: /hand over|change the technician|assign/i })).toBeNull();
  });
});
