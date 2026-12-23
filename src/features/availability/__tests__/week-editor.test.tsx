// @vitest-environment jsdom
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const actions = vi.hoisted(() => ({ saveWeeklyAction: vi.fn(), addTimeOffAction: vi.fn(), removeTimeOffAction: vi.fn() }));
vi.mock("../actions", () => actions);
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn() } }));

import type { Availability } from "@/types/api";
import { WeekEditor } from "../components/week-editor";

const unset: Availability = { weeklySet: false, weekly: [], timeOff: [] };
const saved: Availability = {
  weeklySet: true,
  weekly: [0, 1, 2, 3, 4, 5, 6].map((weekday) => ({ weekday, isOff: weekday === 0, startTime: "08:00", endTime: weekday === 5 ? "24:00" : "20:00" })),
  timeOff: [],
};
const render_ = (availability: Availability) => render(<WeekEditor personId="p1" personName="Asha" availability={availability} />);

beforeEach(() => {
  actions.saveWeeklyAction.mockResolvedValue({ ok: true, data: saved });
});
afterEach(cleanup);

describe("WeekEditor", () => {
  it("starts from Monday to Friday 09:00–18:00 when no week is saved, Monday first", () => {
    render_(unset);
    expect(screen.getByText(/any day and time/)).toBeTruthy();
    const days = screen.getAllByRole("checkbox").map((box) => (box as HTMLElement).id);
    expect(days).toEqual(["working-1", "working-2", "working-3", "working-4", "working-5", "working-6", "working-0"]);
    expect(screen.getByLabelText("Monday from")).toHaveProperty("value", "09:00");
    expect(screen.getByLabelText("Monday until")).toHaveProperty("value", "18:00");
    expect(screen.queryByLabelText("Saturday from")).toBeNull(); // a day off has no hours
    expect(screen.queryByRole("button", { name: /Remove the limits/ })).toBeNull();
  });

  it("shows a saved week, with the end of the day as midnight", () => {
    render_(saved);
    expect(screen.getByLabelText("Monday from")).toHaveProperty("value", "08:00");
    expect(screen.getByLabelText("Friday until")).toHaveProperty("value", "00:00");
    expect(screen.getByText("(until midnight)")).toBeTruthy();
    expect(screen.getByText(/Works 6 days a week/)).toBeTruthy();
  });

  it("turning a day on or off shows or hides its hours", async () => {
    render_(unset);
    await userEvent.click(screen.getByRole("checkbox", { name: /Saturday/ }));
    expect(screen.getByLabelText("Saturday from")).toBeTruthy();
    await userEvent.click(screen.getByRole("checkbox", { name: /Monday/ }));
    expect(screen.queryByLabelText("Monday from")).toBeNull();
  });

  it("saves the week as edited: hours for working days only, midnight sent as 24:00", async () => {
    render_(unset);
    const until = screen.getByLabelText("Tuesday until");
    await userEvent.clear(until);
    await userEvent.type(until, "00:00");
    await userEvent.click(screen.getByRole("button", { name: "Save working hours" }));
    await waitFor(() => expect(actions.saveWeeklyAction).toHaveBeenCalledTimes(1));
    const [personId, body] = actions.saveWeeklyAction.mock.calls[0]!;
    expect(personId).toBe("p1");
    expect(body.days).toHaveLength(7);
    expect(body.days.find((d: { weekday: number }) => d.weekday === 2)).toEqual({ weekday: 2, isOff: false, startTime: "09:00", endTime: "24:00" });
    expect(body.days.find((d: { weekday: number }) => d.weekday === 0)).toEqual({ weekday: 0, isOff: true });
  });

  it("removes the limits with an empty week", async () => {
    render_(saved);
    await userEvent.click(screen.getByRole("button", { name: /Remove the limits/ }));
    await waitFor(() => expect(actions.saveWeeklyAction).toHaveBeenCalledWith("p1", { days: [] }));
  });

  it("shows what the API refused", async () => {
    actions.saveWeeklyAction.mockResolvedValue({ ok: false, error: { code: "NOT_FOUND", message: "We couldn't find that technician." } });
    render_(unset);
    await userEvent.click(screen.getByRole("button", { name: "Save working hours" }));
    expect((await screen.findByRole("alert")).textContent).toContain("We couldn't find that technician.");
  });
});
