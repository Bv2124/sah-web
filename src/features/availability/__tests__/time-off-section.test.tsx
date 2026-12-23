// @vitest-environment jsdom
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const actions = vi.hoisted(() => ({ saveWeeklyAction: vi.fn(), addTimeOffAction: vi.fn(), removeTimeOffAction: vi.fn() }));
vi.mock("../actions", () => actions);
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn() } }));

import { TimeOffSection } from "../components/time-off-section";

const items = [{ id: "t1", startAt: "2099-12-20T03:30:00.000Z", endAt: "2099-12-21T03:30:00.000Z", note: "Wedding" }];

beforeEach(() => {
  actions.addTimeOffAction.mockResolvedValue({ ok: true, data: { weeklySet: false, weekly: [], timeOff: items } });
  actions.removeTimeOffAction.mockResolvedValue({ ok: true, data: { weeklySet: false, weekly: [], timeOff: [] } });
});
afterEach(cleanup);

const render_ = (timeOff = items) => render(<TimeOffSection personId="p1" personName="Asha" timeOff={timeOff} />);
const type = async (label: string, value: string) => userEvent.type(screen.getByLabelText(label), value);

describe("TimeOffSection", () => {
  it("says so when there is none", () => {
    render_([]);
    expect(screen.getByText("No time off is set.")).toBeTruthy();
  });

  it("lists time off in India time, with its note", () => {
    render_();
    expect(screen.getByText(/Sun 20 Dec, 09:00 – Mon 21 Dec, 09:00/)).toBeTruthy();
    expect(screen.getByText(/· Wedding/)).toBeTruthy();
  });

  it("asks for both times before calling the API", async () => {
    render_([]);
    await userEvent.click(screen.getByRole("button", { name: "Add time off" }));
    expect(await screen.findByText("Choose when it starts.")).toBeTruthy();
    expect(screen.getByText("Choose when it ends.")).toBeTruthy();
    expect(actions.addTimeOffAction).not.toHaveBeenCalled();
  });

  it("adds time off with the note", async () => {
    render_([]);
    await type("From", "2099-12-20T09:00");
    await type("Until", "2099-12-21T09:00");
    await type("Note (optional)", "Wedding");
    await userEvent.click(screen.getByRole("button", { name: "Add time off" }));
    await waitFor(() => expect(actions.addTimeOffAction).toHaveBeenCalledWith("p1", { startAt: "2099-12-20T09:00", endAt: "2099-12-21T09:00", note: "Wedding" }));
  });

  it("shows the API's reason, such as a service they already have", async () => {
    actions.addTimeOffAction.mockResolvedValue({
      ok: false,
      error: { code: "TECHNICIAN_BUSY", message: "This person already has SAH-000006 on Thu 31 Dec, 10:00–12:00. Ask staff to move it or give it to someone else first." },
    });
    render_([]);
    await type("From", "2099-12-31T09:00");
    await type("Until", "2099-12-31T18:00");
    await userEvent.click(screen.getByRole("button", { name: "Add time off" }));
    expect((await screen.findByRole("alert")).textContent).toContain("SAH-000006");
  });

  it("asks before removing, then removes that one", async () => {
    render_();
    await userEvent.click(screen.getByRole("button", { name: /^Remove time off/ }));
    const dialog = await screen.findByRole("alertdialog");
    expect(within(dialog).getByText(/Asha can be given services/)).toBeTruthy();
    await userEvent.click(within(dialog).getByRole("button", { name: "Remove time off" }));
    await waitFor(() => expect(actions.removeTimeOffAction).toHaveBeenCalledWith("p1", "t1"));
  });
});
