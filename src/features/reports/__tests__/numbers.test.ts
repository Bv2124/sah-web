import { describe, expect, it } from "vitest";
import { countOf, formatCount, formatPercent, rupeeTicks } from "../numbers";

describe("formatCount, countOf and formatPercent", () => {
  it("groups digits the Indian way", () => {
    expect(formatCount(0)).toBe("0");
    expect(formatCount(1234)).toBe("1,234");
    expect(formatCount(1234567)).toBe("12,34,567");
  });

  it("names a count with the right word", () => {
    expect(countOf(1, "payment", "payments")).toBe("1 payment");
    expect(countOf(0, "payment", "payments")).toBe("0 payments");
    expect(countOf(1234, "service", "services")).toBe("1,234 services");
  });

  it("rounds a share to a whole percent", () => {
    expect(formatPercent(0.8)).toBe("80%");
    expect(formatPercent(2 / 3)).toBe("67%");
    expect(formatPercent(1)).toBe("100%");
  });
});

describe("rupeeTicks", () => {
  it("writes amounts in full below a lakh", () => {
    const tick = rupeeTicks(7_500_000); // ₹75,000
    expect(tick(0)).toBe("₹0");
    expect(tick(2_500_000)).toBe("₹25,000");
    expect(tick(7_500_000)).toBe("₹75,000");
    expect(tick(12_350)).toBe("₹123.50");
  });

  it("writes every tick in lakh once the axis reaches one", () => {
    const tick = rupeeTicks(25_000_000); // ₹2,50,000
    expect(tick(0)).toBe("₹0");
    expect(tick(5_000_000)).toBe("₹0.5 L");
    expect(tick(10_000_000)).toBe("₹1 L");
    expect(tick(25_000_000)).toBe("₹2.5 L");
  });

  it("writes every tick in crore once the axis reaches one", () => {
    const tick = rupeeTicks(1_200_000_000); // ₹1.2 crore
    expect(tick(1_200_000_000)).toBe("₹1.2 Cr");
    expect(tick(500_000_000)).toBe("₹0.5 Cr");
  });
});
