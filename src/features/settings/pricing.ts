// Pricing settings: typing in friendly units (₹ an hour, "1.5×", "70%") and sending whole numbers (paise, basis points).
// All the maths is on digits as text and on integers – never `Number("250.10") * 100`, which drifts – so what an
// administrator types is exactly what is saved (250.10 → 25010).
import { formatRupees } from "@/lib/format";
import type { PricingSettings } from "@/types/api";

export type ParsedNumber = { ok: true; value: number } | { ok: false; reason: "empty" | "format" | "decimals" | "large" };

/**
 * Text → a whole number of the smallest unit: ("250.10", 2) → 25010, ("1.5", 4) → 15000, ("70", 2) → 7000.
 * Spaces, commas (also Indian grouping), ₹, % and a trailing × / x are ignored. A minus sign, letters, two dots or
 * more decimals than the unit has ("250.505") are refused – never rounded silently.
 */
export function parseScaled(text: string, decimals: number): ParsedNumber {
  const cleaned = text
    .replace(/[\s,₹%]/g, "")
    .replace(/[×xX]$/, "");
  if (cleaned === "") return { ok: false, reason: "empty" };
  const match = /^(\d*)(?:\.(\d*))?$/.exec(cleaned);
  if (!match) return { ok: false, reason: "format" };
  const whole = match[1] ?? "";
  const fraction = match[2] ?? "";
  if (whole === "" && fraction === "") return { ok: false, reason: "format" };
  if (fraction.length > decimals) return { ok: false, reason: "decimals" };
  if (whole.replace(/^0+/, "").length > 9) return { ok: false, reason: "large" };
  return { ok: true, value: Number(whole || "0") * 10 ** decimals + Number(fraction.padEnd(decimals, "0") || "0") };
}

/** A whole number of the smallest unit → text, trimmed to `minDecimals` at least: (25010, 2, 2) → "250.10", (7050, 2, 0) → "70.5". */
export function scaledToText(value: number, decimals: number, minDecimals: number): string {
  const scale = 10 ** decimals;
  const whole = Math.floor(value / scale);
  let fraction = String(value % scale).padStart(decimals, "0");
  while (fraction.length > minDecimals && fraction.endsWith("0")) fraction = fraction.slice(0, -1);
  return fraction === "" ? String(whole) : `${whole}.${fraction}`;
}

const RUPEE_DECIMALS = 2; // paise
const MULTIPLIER_DECIMALS = 4; // basis points: 10000 = 1×
const PERCENT_DECIMALS = 2; // basis points: 10000 = 100%

export const paiseToRupeesText = (paise: number): string => scaledToText(paise, RUPEE_DECIMALS, 2);
export const bpToMultiplierText = (bp: number): string => scaledToText(bp, MULTIPLIER_DECIMALS, 1);
export const bpToPercentText = (bp: number): string => scaledToText(bp, PERCENT_DECIMALS, 0);

export const rupeesTextToPaise = (text: string): ParsedNumber => parseScaled(text, RUPEE_DECIMALS);
export const multiplierTextToBp = (text: string): ParsedNumber => parseScaled(text, MULTIPLIER_DECIMALS);
export const percentTextToBp = (text: string): ParsedNumber => parseScaled(text, PERCENT_DECIMALS);

/** "1.5×" – the multiplier in words for a hint. */
export const multiplierWords = (bp: number): string => `${bpToMultiplierText(bp)}×`;
/** "70%" */
export const percentWords = (bp: number): string => `${bpToPercentText(bp)}%`;

/** What the pricing form holds: everything is text until it is checked. */
export interface PricingFormValues {
  rate: Record<string, string>;
  overnight: string;
  share: string;
}

/** The numbers in force (or the built-in ones) as the form's text. */
export function pricingToForm(source: Pick<PricingSettings, "hourlyRatePaise" | "overnightMultiplierBp" | "techShareBp">): PricingFormValues {
  return {
    rate: Object.fromEntries(Object.entries(source.hourlyRatePaise).map(([type, paise]) => [type, paiseToRupeesText(paise)])),
    overnight: bpToMultiplierText(source.overnightMultiplierBp),
    share: bpToPercentText(source.techShareBp),
  };
}

/** What PUT /api/settings/pricing takes. */
export interface PricingBody {
  hourlyRatePaise: Record<string, number>;
  overnightMultiplierBp: number;
  techShareBp: number;
}

const FORMAT_HELP = {
  rupees: "Enter an amount in rupees, like 250 or 250.50.",
  multiplier: "Enter a number like 1.5.",
  percent: "Enter a percentage like 70.",
};

function reasonText(kind: keyof typeof FORMAT_HELP, reason: Exclude<ParsedNumber, { ok: true }>["reason"], empty: string): string {
  if (reason === "empty") return empty;
  if (reason === "decimals") {
    return kind === "rupees" ? "Use at most 2 digits after the dot (paise)." : kind === "percent" ? "Use at most 2 digits after the dot." : "Use at most 4 digits after the dot.";
  }
  if (reason === "large") return "That number is too big.";
  return FORMAT_HELP[kind];
}

export type PricingCheck = { ok: true; body: PricingBody } | { ok: false; errors: Record<string, string> };

/**
 * Checks what was typed against the API's limits and converts it. `errors` is keyed like the form's fields
 * (`rate.HOUSEHOLD`, `overnight`, `share`), each message in words. The API checks everything again.
 */
export function checkPricingForm(values: PricingFormValues, limits: PricingSettings["limits"]): PricingCheck {
  const errors: Record<string, string> = {};
  const hourlyRatePaise: Record<string, number> = {};

  for (const [type, text] of Object.entries(values.rate)) {
    const parsed = rupeesTextToPaise(text);
    if (!parsed.ok) errors[`rate.${type}`] = reasonText("rupees", parsed.reason, "Enter the rate for an hour.");
    else if (parsed.value < limits.ratePaise.min || parsed.value > limits.ratePaise.max) {
      errors[`rate.${type}`] = `Use between ${formatRupees(limits.ratePaise.min)} and ${formatRupees(limits.ratePaise.max)} an hour.`;
    } else hourlyRatePaise[type] = parsed.value;
  }

  const multiplier = multiplierTextToBp(values.overnight);
  let overnightMultiplierBp = 0;
  if (!multiplier.ok) errors["overnight"] = reasonText("multiplier", multiplier.reason, "Enter the overnight multiplier.");
  else if (multiplier.value < limits.overnightMultiplierBp.min || multiplier.value > limits.overnightMultiplierBp.max) {
    errors["overnight"] = `Use between ${multiplierWords(limits.overnightMultiplierBp.min)} and ${multiplierWords(limits.overnightMultiplierBp.max)}.`;
  } else overnightMultiplierBp = multiplier.value;

  const share = percentTextToBp(values.share);
  let techShareBp = 0;
  if (!share.ok) errors["share"] = reasonText("percent", share.reason, "Enter the technician's share.");
  else if (share.value < limits.techShareBp.min || share.value > limits.techShareBp.max) {
    errors["share"] = `Use between ${percentWords(limits.techShareBp.min)} and ${percentWords(limits.techShareBp.max)}.`;
  } else techShareBp = share.value;

  if (Object.keys(errors).length > 0) return { ok: false, errors };
  return { ok: true, body: { hourlyRatePaise, overnightMultiplierBp, techShareBp } };
}

/** The API's field names (`hourlyRatePaise.HOUSEHOLD`, `overnightMultiplierBp`, `techShareBp`) → the form's. */
export function formFieldFor(apiField: string): string | null {
  if (apiField.startsWith("hourlyRatePaise.")) return `rate.${apiField.slice("hourlyRatePaise.".length)}`;
  if (apiField === "overnightMultiplierBp") return "overnight";
  if (apiField === "techShareBp") return "share";
  return null;
}
