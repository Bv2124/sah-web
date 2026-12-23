// @vitest-environment jsdom
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const actions = vi.hoisted(() => ({ savePricingAction: vi.fn() }));
vi.mock("../actions", () => actions);
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn() } }));

import type { PricingSettings } from "@/types/api";
import { PricingForm, PricingSummary } from "../components/pricing-form";

const settings: PricingSettings = {
  hourlyRatePaise: { HOUSEHOLD: 25000, ELDER_CARE: 35000 },
  overnightMultiplierBp: 15000,
  techShareBp: 7000,
  placeholder: false,
  updatedAt: "2026-12-01T05:00:00.000Z",
  defaults: { hourlyRatePaise: { HOUSEHOLD: 25000, ELDER_CARE: 35000 }, overnightMultiplierBp: 15000, techShareBp: 7000 },
  limits: { ratePaise: { min: 1, max: 10000000 }, overnightMultiplierBp: { min: 10000, max: 30000 }, techShareBp: { min: 1000, max: 10000 } },
};
const kinds = [
  { type: "HOUSEHOLD", label: "Household activities" },
  { type: "ELDER_CARE", label: "Elder care" },
];
const household = () => screen.getByLabelText(/household activities/i) as HTMLInputElement;
const overnight = () => screen.getByLabelText(/overnight multiplier/i) as HTMLInputElement;
const share = () => screen.getByLabelText(/technician’s share/i) as HTMLInputElement;
const save = () => screen.getByRole("button", { name: /^Save/ }) as HTMLButtonElement;

async function retype(input: HTMLInputElement, text: string) {
  await userEvent.clear(input);
  await userEvent.type(input, text);
}

beforeEach(() => {
  actions.savePricingAction.mockResolvedValue({ ok: true, data: settings });
});
afterEach(cleanup);

describe("PricingForm", () => {
  it("shows the prices in rupees, the multiplier as 1.5 and the share as 70, with the standard ones and what a change touches", () => {
    render(<PricingForm settings={settings} kinds={kinds} />);
    expect(household().value).toBe("250.00");
    expect(overnight().value).toBe("1.5");
    expect(share().value).toBe("70");
    expect(screen.getAllByText(/Standard: ₹250\.00/).length).toBeGreaterThan(0);
    expect(screen.getByText(/Standard: 1\.5×/)).toBeTruthy();
    expect(screen.getByText(/Standard: 70%/)).toBeTruthy();
    expect(screen.getByText("Changes apply to new bookings and re-pricing; existing bookings keep their price.")).toBeTruthy();
    expect(screen.queryByText(/placeholder prices/i)).toBeNull();
  });

  it("can't be saved until something changes, and sends exact paise and basis points", async () => {
    render(<PricingForm settings={settings} kinds={kinds} />);
    expect(save().disabled).toBe(true);
    await retype(household(), "250.10");
    await retype(overnight(), "1.75");
    await retype(share(), "62.5");
    expect(screen.getByText(/That is ₹250\.10 an hour\./)).toBeTruthy();
    expect(save().disabled).toBe(false);
    await userEvent.click(save());
    await waitFor(() =>
      expect(actions.savePricingAction).toHaveBeenCalledWith({
        hourlyRatePaise: { HOUSEHOLD: 25010, ELDER_CARE: 35000 },
        overnightMultiplierBp: 17500,
        techShareBp: 6250,
      }),
    );
  });

  it("says what is wrong next to the field and doesn't call the API", async () => {
    render(<PricingForm settings={settings} kinds={kinds} />);
    await retype(household(), "250.505");
    await retype(overnight(), "4");
    await userEvent.click(save());
    expect(await screen.findByText("Use at most 2 digits after the dot (paise).")).toBeTruthy();
    expect(screen.getByText("Use between 1.0× and 3.0×.")).toBeTruthy();
    expect(actions.savePricingAction).not.toHaveBeenCalled();
  });

  it("puts the API's field messages on the right fields", async () => {
    actions.savePricingAction.mockResolvedValue({
      ok: false,
      error: {
        code: "VALIDATION_ERROR",
        message: "Please check the highlighted details.",
        fields: { "hourlyRatePaise.ELDER_CARE": "Elder care can be at most ₹1,00,000.00 an hour.", techShareBp: "Choose 10% to 100%." },
      },
    });
    render(<PricingForm settings={settings} kinds={kinds} />);
    await retype(share(), "80");
    await userEvent.click(save());
    expect(await screen.findByText("Elder care can be at most ₹1,00,000.00 an hour.")).toBeTruthy();
    expect(screen.getByText("Choose 10% to 100%.")).toBeTruthy();
  });

  it("shows a refusal that names no field above the form", async () => {
    actions.savePricingAction.mockResolvedValue({ ok: false, error: { code: "FORBIDDEN", message: "You don't have permission to do that." } });
    render(<PricingForm settings={settings} kinds={kinds} />);
    await retype(share(), "80");
    await userEvent.click(save());
    expect(await screen.findByText("You don't have permission to do that.")).toBeTruthy();
  });

  it("puts the built-in numbers back in the boxes, ready to save", async () => {
    render(<PricingForm settings={{ ...settings, hourlyRatePaise: { HOUSEHOLD: 27500, ELDER_CARE: 35000 }, techShareBp: 6000 }} kinds={kinds} />);
    expect(household().value).toBe("275.00");
    await userEvent.click(screen.getByRole("button", { name: "Reset to defaults" }));
    expect(household().value).toBe("250.00");
    expect(share().value).toBe("70");
    expect(actions.savePricingAction).not.toHaveBeenCalled();
    expect(save().disabled).toBe(false);
  });

  it("tells people the prices are placeholders until real ones are saved, and lets them save the numbers as they are", async () => {
    render(<PricingForm settings={{ ...settings, placeholder: true, updatedAt: null }} kinds={kinds} />);
    expect(screen.getByText("These are placeholder prices – set your real prices.")).toBeTruthy();
    expect(save().disabled).toBe(false);
    await userEvent.click(save());
    await waitFor(() => expect(actions.savePricingAction).toHaveBeenCalledTimes(1));
  });
});

describe("PricingSummary (what a coordinator sees)", () => {
  it("shows the prices in words and offers no way to save", () => {
    render(<PricingSummary settings={settings} kinds={kinds} />);
    expect(screen.getByText("₹250.00 an hour")).toBeTruthy();
    expect(screen.getByText("₹350.00 an hour")).toBeTruthy();
    expect(screen.getByText(/1\.5× the hourly rate/)).toBeTruthy();
    expect(screen.getByText(/70% of the service amount/)).toBeTruthy();
    expect(screen.getByText(/Only an administrator can change the prices/)).toBeTruthy();
    expect(screen.queryByRole("button")).toBeNull();
    expect(screen.queryByRole("textbox")).toBeNull();
  });

  it("flags placeholder prices here too", () => {
    render(<PricingSummary settings={{ ...settings, placeholder: true, updatedAt: null }} kinds={kinds} />);
    expect(screen.getByText("These are placeholder prices – set your real prices.")).toBeTruthy();
  });
});
