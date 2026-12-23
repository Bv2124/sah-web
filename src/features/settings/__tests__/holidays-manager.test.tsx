// @vitest-environment jsdom
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const actions = vi.hoisted(() => ({ addHolidayAction: vi.fn(), removeHolidayAction: vi.fn() }));
const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn(), warning: vi.fn() }));
vi.mock("../actions", () => actions);
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock("sonner", () => ({ toast }));

import { HolidaysManager } from "../components/holidays-manager";

const holidays = [
  { id: "h1", date: "2099-12-25", name: "Christmas" },
  { id: "h2", date: "2099-12-31", name: "Year end" },
];

beforeEach(() => {
  actions.addHolidayAction.mockResolvedValue({ ok: true, data: { id: "h3", date: "2099-11-01", name: "Diwali", servicesOnThatDay: 0 } });
  actions.removeHolidayAction.mockResolvedValue({ ok: true, data: undefined });
});
afterEach(cleanup);

const fill = async (date: string, name: string) => {
  const day = screen.getByLabelText("Day") as HTMLInputElement;
  await userEvent.type(day, date);
  await userEvent.type(screen.getByLabelText("Name"), name);
};

describe("HolidaysManager", () => {
  it("says so when there are no holidays", () => {
    render(<HolidaysManager holidays={[]} />);
    expect(screen.getByText(/No holidays are set/)).toBeTruthy();
  });

  it("lists each holiday with the day in words", () => {
    render(<HolidaysManager holidays={holidays} />);
    expect(screen.getByText(/Fri 25 Dec/)).toBeTruthy();
    expect(screen.getByText(/Thu 31 Dec/)).toBeTruthy();
    expect(screen.getByText(/· Christmas/)).toBeTruthy();
    expect(screen.getAllByRole("button", { name: /Remove/ })).toHaveLength(2);
  });

  it("asks for a day and a name before calling the API", async () => {
    render(<HolidaysManager holidays={[]} />);
    await userEvent.click(screen.getByRole("button", { name: "Add holiday" }));
    expect(await screen.findByText("Choose a day.")).toBeTruthy();
    expect(screen.getByText("Give the holiday a name.")).toBeTruthy();
    expect(actions.addHolidayAction).not.toHaveBeenCalled();
  });

  it("adds a holiday, tidies the name, and empties the form", async () => {
    render(<HolidaysManager holidays={[]} />);
    await fill("2099-11-01", "  Diwali ");
    await userEvent.click(screen.getByRole("button", { name: "Add holiday" }));
    await waitFor(() => expect(actions.addHolidayAction).toHaveBeenCalledWith({ date: "2099-11-01", name: "Diwali" }));
    await waitFor(() => expect((screen.getByLabelText("Name") as HTMLInputElement).value).toBe(""));
    expect(toast.warning).not.toHaveBeenCalled();
  });

  it("warns, in words, when services are already booked on that day", async () => {
    actions.addHolidayAction.mockResolvedValue({ ok: true, data: { id: "h3", date: "2099-11-01", name: "Diwali", servicesOnThatDay: 2 } });
    render(<HolidaysManager holidays={[]} />);
    await fill("2099-11-01", "Diwali");
    await userEvent.click(screen.getByRole("button", { name: "Add holiday" }));
    await waitFor(() => expect(toast.warning).toHaveBeenCalledWith(expect.stringContaining("2 services are already booked on that day")));
  });

  it("shows the API's refusal next to the day", async () => {
    actions.addHolidayAction.mockResolvedValue({ ok: false, error: { code: "ALREADY_SAVED", message: "2099-11-01 is already a holiday (Diwali).", fields: { date: "Already a holiday." } } });
    render(<HolidaysManager holidays={[]} />);
    await fill("2099-11-01", "Again");
    await userEvent.click(screen.getByRole("button", { name: "Add holiday" }));
    expect(await screen.findByText("Already a holiday.")).toBeTruthy();
  });

  it("asks before removing, then removes that holiday", async () => {
    render(<HolidaysManager holidays={holidays} />);
    await userEvent.click(screen.getByRole("button", { name: "Remove Christmas" }));
    const dialog = await screen.findByRole("alertdialog");
    expect(within(dialog).getByText(/ordinary working day again/)).toBeTruthy();
    expect(actions.removeHolidayAction).not.toHaveBeenCalled();
    await userEvent.click(within(dialog).getByRole("button", { name: "Remove holiday" }));
    await waitFor(() => expect(actions.removeHolidayAction).toHaveBeenCalledWith("h1"));
  });
});
