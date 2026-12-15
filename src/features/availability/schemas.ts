import { z } from "zod";

// What the availability forms (and the server actions behind them) accept. The API checks everything again.

const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Use 24-hour time like 09:00.");
const endTime = z.union([time, z.literal("24:00")]);

export const weeklySchema = z.object({
  // Empty = no limits again. Otherwise all seven days, once each.
  days: z
    .array(
      z.object({
        weekday: z.number().int().min(0).max(6),
        isOff: z.boolean(),
        startTime: time.optional(),
        endTime: endTime.optional(),
      }),
    )
    .max(7),
});

export const timeOffSchema = z.object({
  /** What a "date and time" box holds: "2026-12-10T10:00", read as India time. */
  startAt: z.string().min(1, "Choose when it starts."),
  endAt: z.string().min(1, "Choose when it ends."),
  note: z.string().trim().max(200, "Use 200 characters or fewer.").optional(),
});
export type TimeOffValues = z.infer<typeof timeOffSchema>;

export const idSchema = z.string().min(1).max(64);
