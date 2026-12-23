// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("../actions", () => ({ promotePersonAction: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn() } }));

import type { PromotionStatus, UserItem } from "@/types/api";
import { PromotionCard, coTechDetail, trainingDetail } from "../components/promotion-card";

const person = { id: "u1", name: "Divya", isActive: true } as UserItem;
const status: PromotionStatus = {
  eligible: false,
  trainingsCompleted: 1,
  trainingsTotal: 4,
  coTechCompleted: 0,
  coTechNeeded: 3,
  coTechRemaining: 3,
  coTechMinMinutes: 60,
  modulesRemaining: [
    { id: "m1", title: "Food safety" },
    { id: "m2", title: "Lifting" },
    { id: "m3", title: "First aid" },
  ],
  reasons: ["Still to do: 3 training modules (Food safety, Lifting, First aid). 3 more co-technician visits of at least 1 hour."],
};
afterEach(cleanup);

describe("PromotionCard", () => {
  it("names the modules still to do, how many visits remain and how long a visit must be, and shows the API's sentence", () => {
    render(<PromotionCard person={person} status={status} />);
    expect(screen.getByText("1 of 4 done. Still to do: Food safety, Lifting, First aid.")).toBeTruthy();
    expect(screen.getByText("0 of 3 done. 3 more to go. Each visit must last at least 1 h.")).toBeTruthy();
    expect(screen.getByText(status.reasons[0]!)).toBeTruthy();
  });

  it("says there are no modules switched on instead of 'no training has been assigned'", () => {
    render(<PromotionCard person={person} status={{ ...status, trainingsTotal: 0, trainingsCompleted: 0, modulesRemaining: [] }} />);
    expect(screen.getByText("There are no training modules switched on yet.")).toBeTruthy();
    expect(screen.queryByText(/No training has been assigned/)).toBeNull();
  });

  it("still works with an older answer that lacks the new fields", () => {
    const older: PromotionStatus = { ...status };
    delete older.modulesRemaining;
    delete older.coTechRemaining;
    delete older.coTechMinMinutes;
    render(<PromotionCard person={person} status={older} />);
    expect(screen.getByText("1 of 4 done")).toBeTruthy();
    expect(screen.getByText("0 of 3 done.")).toBeTruthy();
  });
});

describe("the detail lines", () => {
  it("are plain sentences", () => {
    expect(trainingDetail({ trainingsTotal: 2, trainingsCompleted: 2 }, [])).toBe("2 of 2 done");
    expect(coTechDetail({ coTechCompleted: 3, coTechNeeded: 3, coTechRemaining: 0, coTechMinMinutes: 90 })).toBe("3 of 3 done. Each visit must last at least 1 h 30 min.");
  });
});
