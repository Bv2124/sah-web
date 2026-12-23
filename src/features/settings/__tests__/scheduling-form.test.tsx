// @vitest-environment jsdom
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const actions = vi.hoisted(() => ({ saveSchedulingAction: vi.fn() }));
vi.mock("../actions", () => actions);
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn() } }));

import type { SchedulingSettings } from "@/types/api";
import { SchedulingForm } from "../components/scheduling-form";

const settings: SchedulingSettings = { minGapMinutes: 120, overnightCooldownMinutes: 240, defaults: { minGapMinutes: 120, overnightCooldownMinutes: 240 } };
const gap = () => screen.getByLabelText(/least time between two services/i) as HTMLInputElement;
const rest = () => screen.getByLabelText(/rest after an overnight service/i) as HTMLInputElement;

beforeEach(() => {
  actions.saveSchedulingAction.mockResolvedValue({ ok: true, data: { ...settings, minGapMinutes: 90 } });
});
afterEach(cleanup);

describe("SchedulingForm", () => {
  it("shows the numbers in force, with what they mean in words and the standard ones", () => {
    render(<SchedulingForm settings={settings} />);
    expect(gap().value).toBe("120");
    expect(rest().value).toBe("240");
    expect(screen.getByText(/That is 2 h\. Standard: 120/)).toBeTruthy();
    expect(screen.getByText(/That is 4 h\. Standard: 240/)).toBeTruthy();
  });

  it("can't be saved until something changes", async () => {
    render(<SchedulingForm settings={settings} />);
    expect((screen.getByRole("button", { name: "Save" }) as HTMLButtonElement).disabled).toBe(true);
    await userEvent.clear(gap());
    await userEvent.type(gap(), "90");
    expect((screen.getByRole("button", { name: "Save" }) as HTMLButtonElement).disabled).toBe(false);
    expect(screen.getByText(/That is 1 h 30 min/)).toBeTruthy();
  });

  it("sends the changed numbers as numbers", async () => {
    render(<SchedulingForm settings={settings} />);
    await userEvent.clear(gap());
    await userEvent.type(gap(), "90");
    await userEvent.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(actions.saveSchedulingAction).toHaveBeenCalledWith({ minGapMinutes: 90, overnightCooldownMinutes: 240 }));
  });

  it("says what is wrong, next to the field, and doesn't call the API", async () => {
    render(<SchedulingForm settings={settings} />);
    await userEvent.clear(gap());
    await userEvent.type(gap(), "-5");
    await userEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(await screen.findByText("Use 0 or more minutes.")).toBeTruthy();
    expect(actions.saveSchedulingAction).not.toHaveBeenCalled();
  });

  it("puts the API's refusal on the form", async () => {
    actions.saveSchedulingAction.mockResolvedValue({ ok: false, error: { code: "FORBIDDEN", message: "You don't have permission to do that." } });
    render(<SchedulingForm settings={settings} />);
    await userEvent.clear(rest());
    await userEvent.type(rest(), "60");
    await userEvent.click(screen.getByRole("button", { name: "Save" }));
    expect((await screen.findByRole("alert")).textContent).toContain("You don't have permission to do that.");
  });

  it("puts the standard numbers back in the boxes, ready to save", async () => {
    render(<SchedulingForm settings={{ ...settings, minGapMinutes: 30, overnightCooldownMinutes: 60 }} />);
    expect(gap().value).toBe("30");
    await userEvent.click(screen.getByRole("button", { name: "Use the standard numbers" }));
    expect(gap().value).toBe("120");
    expect(rest().value).toBe("240");
    expect((screen.getByRole("button", { name: "Save" }) as HTMLButtonElement).disabled).toBe(false);
  });
});
