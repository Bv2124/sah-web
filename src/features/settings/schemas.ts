import { z } from "zod";

// What the Settings forms (and the server actions behind them) accept. The API checks everything again.

const minutes = (what: string, max: number) =>
  z.coerce
    .number({ error: `Enter ${what} in minutes.` })
    .int("Use whole minutes.")
    .min(0, "Use 0 or more minutes.")
    .max(max, `Use at most ${max} minutes.`);

export const schedulingSchema = z.object({
  minGapMinutes: minutes("the time between services", 720),
  overnightCooldownMinutes: minutes("the rest after an overnight service", 1440),
});
/** What the form holds (minutes are still text there) and what the action receives (numbers). */
export type SchedulingFormValues = z.input<typeof schedulingSchema>;
export type SchedulingValues = z.output<typeof schedulingSchema>;

/**
 * What the pricing action accepts: whole paise and whole basis points (the form turns "₹250.10", "1.5×" and "70%" into
 * these – features/settings/pricing.ts). The API holds the real limits and answers in rupees, so only sanity bounds here.
 */
export const pricingSchema = z.object({
  hourlyRatePaise: z.record(z.string().min(1).max(40), z.number("Enter the rate for an hour.").int("Use whole paise.").min(1, "Enter the rate for an hour.").max(1_000_000_000, "That rate is too big.")),
  overnightMultiplierBp: z.number("Enter the overnight multiplier.").int("Use whole basis points.").min(1).max(1_000_000),
  techShareBp: z.number("Enter the technician's share.").int("Use whole basis points.").min(1).max(1_000_000),
});
export type PricingValues = z.infer<typeof pricingSchema>;

export const holidaySchema = z.object({
  date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Choose a day.")
    .refine((value) => {
      const [y, m, d] = value.split("-").map(Number) as [number, number, number];
      const date = new Date(Date.UTC(y, m - 1, d));
      return date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d;
    }, "Enter a real date."),
  name: z.string().trim().min(1, "Give the holiday a name.").max(80, "Use 80 characters or fewer."),
});
export type HolidayValues = z.infer<typeof holidaySchema>;

export const idSchema = z.string().min(1).max(64);
