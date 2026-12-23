import { describe, expect, it } from "vitest";
import type { PricingSettings } from "@/types/api";
import {
  bpToMultiplierText,
  bpToPercentText,
  checkPricingForm,
  formFieldFor,
  multiplierTextToBp,
  paiseToRupeesText,
  parseScaled,
  percentTextToBp,
  pricingToForm,
  rupeesTextToPaise,
  scaledToText,
} from "../pricing";

const limits: PricingSettings["limits"] = {
  ratePaise: { min: 1, max: 10000000 },
  overnightMultiplierBp: { min: 10000, max: 30000 },
  techShareBp: { min: 1000, max: 10000 },
};

const value = (result: ReturnType<typeof parseScaled>) => (result.ok ? result.value : result.reason);

describe("rupees ↔ paise (whole numbers only, no float drift)", () => {
  it.each([
    ["250", 25000],
    ["250.10", 25010],
    ["250.1", 25010],
    ["0.07", 7],
    ["0.01", 1],
    [".5", 50],
    ["1,00,000", 10000000],
    ["₹ 1,234.56", 123456],
    ["19.99", 1999],
    ["1.15", 115],
    ["8.2", 820],
    ["4.35", 435],
  ])("reads %s as %i paise", (text, paise) => {
    expect(value(rupeesTextToPaise(text))).toBe(paise);
  });

  it("refuses what is not an amount, and never rounds extra digits away", () => {
    expect(value(rupeesTextToPaise(""))).toBe("empty");
    expect(value(rupeesTextToPaise("  "))).toBe("empty");
    expect(value(rupeesTextToPaise("abc"))).toBe("format");
    expect(value(rupeesTextToPaise("-5"))).toBe("format");
    expect(value(rupeesTextToPaise("1.2.3"))).toBe("format");
    expect(value(rupeesTextToPaise("."))).toBe("format");
    expect(value(rupeesTextToPaise("250.505"))).toBe("decimals");
    expect(value(rupeesTextToPaise("99999999999"))).toBe("large");
  });

  it("shows paise as rupees with two digits and gets the same number back", () => {
    expect(paiseToRupeesText(25010)).toBe("250.10");
    expect(paiseToRupeesText(25000)).toBe("250.00");
    expect(paiseToRupeesText(7)).toBe("0.07");
    expect(paiseToRupeesText(10000000)).toBe("100000.00");
    for (const paise of [1, 7, 99, 100, 1999, 25010, 35000, 123456, 9999999, 10000000]) {
      expect(value(rupeesTextToPaise(paiseToRupeesText(paise)))).toBe(paise);
    }
  });
});

describe("multiplier and percentage ↔ basis points", () => {
  it("reads the multiplier, with or without the × sign", () => {
    expect(value(multiplierTextToBp("1.5"))).toBe(15000);
    expect(value(multiplierTextToBp("1.5×"))).toBe(15000);
    expect(value(multiplierTextToBp("2x"))).toBe(20000);
    expect(value(multiplierTextToBp("1.2345"))).toBe(12345);
    expect(value(multiplierTextToBp("1.23456"))).toBe("decimals");
  });

  it("reads the percentage, with or without the % sign", () => {
    expect(value(percentTextToBp("70"))).toBe(7000);
    expect(value(percentTextToBp("70%"))).toBe(7000);
    expect(value(percentTextToBp("62.5"))).toBe(6250);
    expect(value(percentTextToBp("33.33"))).toBe(3333);
    expect(value(percentTextToBp("33.333"))).toBe("decimals");
  });

  it("shows basis points in plain units and round-trips them", () => {
    expect(bpToMultiplierText(15000)).toBe("1.5");
    expect(bpToMultiplierText(20000)).toBe("2.0");
    expect(bpToMultiplierText(12345)).toBe("1.2345");
    expect(bpToPercentText(7000)).toBe("70");
    expect(bpToPercentText(7050)).toBe("70.5");
    expect(bpToPercentText(3333)).toBe("33.33");
    for (const bp of [10000, 10001, 15000, 17500, 29999, 30000]) expect(value(multiplierTextToBp(bpToMultiplierText(bp)))).toBe(bp);
    for (const bp of [1000, 1001, 3333, 7000, 7050, 10000]) expect(value(percentTextToBp(bpToPercentText(bp)))).toBe(bp);
  });

  it("trims trailing zeros only down to the minimum", () => {
    expect(scaledToText(7000, 2, 0)).toBe("70");
    expect(scaledToText(7000, 2, 2)).toBe("70.00");
  });
});

describe("the pricing form's check", () => {
  const typed = { rate: { HOUSEHOLD: "250.10", ELDER_CARE: "350" }, overnight: "1.5×", share: "70%" };

  it("turns what was typed into paise and basis points", () => {
    expect(checkPricingForm(typed, limits)).toEqual({
      ok: true,
      body: { hourlyRatePaise: { HOUSEHOLD: 25010, ELDER_CARE: 35000 }, overnightMultiplierBp: 15000, techShareBp: 7000 },
    });
  });

  it("says what is wrong next to each field, in words", () => {
    const checked = checkPricingForm({ rate: { HOUSEHOLD: "", ELDER_CARE: "100001", MEAL_PREP: "0" }, overnight: "3.5", share: "5" }, limits);
    expect(checked).toEqual({
      ok: false,
      errors: {
        "rate.HOUSEHOLD": "Enter the rate for an hour.",
        "rate.ELDER_CARE": "Use between ₹0.01 and ₹1,00,000.00 an hour.",
        "rate.MEAL_PREP": "Use between ₹0.01 and ₹1,00,000.00 an hour.",
        overnight: "Use between 1.0× and 3.0×.",
        share: "Use between 10% and 100%.",
      },
    });
  });

  it("accepts exactly the limits", () => {
    const edges = checkPricingForm({ rate: { HOUSEHOLD: "0.01", ELDER_CARE: "100000" }, overnight: "1", share: "100" }, limits);
    expect(edges).toMatchObject({ ok: true, body: { hourlyRatePaise: { HOUSEHOLD: 1, ELDER_CARE: 10000000 }, overnightMultiplierBp: 10000, techShareBp: 10000 } });
  });

  it("starts from the numbers in force", () => {
    expect(pricingToForm({ hourlyRatePaise: { HOUSEHOLD: 25000, MEAL_PREP: 30050 }, overnightMultiplierBp: 15000, techShareBp: 7000 })).toEqual({
      rate: { HOUSEHOLD: "250.00", MEAL_PREP: "300.50" },
      overnight: "1.5",
      share: "70",
    });
  });

  it("maps the API's field names onto the form's", () => {
    expect(formFieldFor("hourlyRatePaise.HOUSEHOLD")).toBe("rate.HOUSEHOLD");
    expect(formFieldFor("overnightMultiplierBp")).toBe("overnight");
    expect(formFieldFor("techShareBp")).toBe("share");
    expect(formFieldFor("something")).toBeNull();
  });
});
