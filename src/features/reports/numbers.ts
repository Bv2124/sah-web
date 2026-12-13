// Numbers on the dashboard, in the Indian style the rest of S@H uses (₹12,34,567.00).
import { formatRupees } from "@/lib/format";

const COUNT = new Intl.NumberFormat("en-IN");

/** 1234567 → "12,34,567". */
export const formatCount = (value: number): string => COUNT.format(value);

/** 1 → "1 payment", 1234 → "1,234 payments". */
export const countOf = (count: number, one: string, many: string): string => `${formatCount(count)} ${count === 1 ? one : many}`;

/** 0.8 → "80%". */
export const formatPercent = (share: number): string => `${Math.round(share * 100)}%`;

const LAKH_PAISE = 100_000 * 100;
const CRORE_PAISE = 10_000_000 * 100;

/** 2.5 → "2.5", 10 → "10", 0.25 → "0.3": one decimal at most. */
const oneDecimal = (value: number): string => String(Math.round(value * 10) / 10);

/**
 * The tick labels of a money axis, in one style for the whole axis (picked by its largest value): in full below a lakh
 * ("₹75,000"), otherwise in lakh ("₹2.5 L") or crore ("₹1.2 Cr"). The tooltip and the table always show the exact amount.
 */
export function rupeeTicks(maxPaise: number): (paise: number) => string {
  if (maxPaise >= CRORE_PAISE) return (paise) => (paise === 0 ? "₹0" : `₹${oneDecimal(paise / CRORE_PAISE)} Cr`);
  if (maxPaise >= LAKH_PAISE) return (paise) => (paise === 0 ? "₹0" : `₹${oneDecimal(paise / LAKH_PAISE)} L`);
  return (paise) => formatRupees(paise).replace(/\.00$/, "");
}
