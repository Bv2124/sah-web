import { z } from "zod";

// What the training forms (and the server actions behind them) accept. The API checks everything again.

export const moduleSchema = z.object({
  title: z.string().trim().min(2, "Enter a title (at least 2 characters).").max(80, "Use 80 characters or fewer."),
  description: z.string().trim().min(1, "Describe what the training covers.").max(1000, "Use 1000 characters or fewer."),
  durationMinutes: z.coerce
    .number({ error: "Enter the length in minutes." })
    .int("Use whole minutes.")
    .min(5, "A training takes at least 5 minutes.")
    .max(600, "A training can be at most 10 hours (600 minutes)."),
});
/** What the form holds (the minutes are still text there) and what the action receives (a number). */
export type ModuleFormValues = z.input<typeof moduleSchema>;
export type ModuleValues = z.output<typeof moduleSchema>;

export const moduleUpdateSchema = z
  .object({ isActive: z.boolean() })
  .extend(moduleSchema.shape)
  .partial()
  .refine((value) => Object.keys(value).length > 0, "Change at least one thing.");

export const assignSchema = z.object({
  traineeId: z.string().min(1, "Choose a trainee.").max(64),
  moduleId: z.string().min(1, "Choose a training.").max(64),
  /** What a "date and time" box holds: "2026-12-10T10:00", read as India time. */
  scheduledFor: z.string().min(1, "Choose a date and time."),
});
export type AssignValues = z.infer<typeof assignSchema>;

export const idSchema = z.string().min(1).max(64);
