import { z } from "zod";

// What the people forms (and the server actions behind them) accept. The API checks everything again and gives the
// specific messages (a phone number that isn't Indian, an email that's taken…); these keep obviously wrong input from
// leaving the browser and make sure a server action never passes unchecked data on.

const name = z.string().trim().min(2, "Enter their full name.").max(80, "Use 80 characters or fewer.");
const email = z.string().trim().min(1, "Enter an email address.").max(254, "That email address is too long.");
const phone = z.string().trim().min(1, "Enter a mobile number.").max(20, "That number is too long.");
/** "" means "no region" in a form; the API wants null. */
const regionId = z.string().max(64);

export const ONBOARD_ROLES = ["TRAINEE", "COORDINATOR"] as const;

export const onboardSchema = z
  .object({ name, email, phone, regionId, role: z.enum(ONBOARD_ROLES, { error: "Choose Trainee or Coordinator." }) })
  .superRefine((value, ctx) => {
    if (value.role === "TRAINEE" && value.regionId === "") {
      ctx.addIssue({ code: "custom", path: ["regionId"], message: "Choose a region." });
    }
  });
export type OnboardValues = z.infer<typeof onboardSchema>;

/** Roles an administrator can move someone to (technicians only come from promotion; administrators are never made here). */
export const EDITABLE_ROLES = ["CLIENT", "TRAINEE", "COORDINATOR"] as const;

export const profileSchema = z.object({ name, phone, regionId });
export type ProfileValues = z.infer<typeof profileSchema>;

export const idSchema = z.string().min(1).max(64);

/**
 * What a server action may send to PATCH /users/:id. The role is limited to the form's own list (EDITABLE_ROLES): the
 * API already allows only an administrator to change roles; this keeps a crafted call from even asking for ADMIN or
 * TECHNICIAN (technicians only come from promotion).
 */
export const updateInputSchema = z
  .object({
    name: name.optional(),
    phone: phone.optional(),
    regionId: regionId.nullable().optional(),
    isActive: z.boolean().optional(),
    role: z.enum(EDITABLE_ROLES).optional(),
  })
  .refine((value) => Object.keys(value).length > 0, "Change at least one thing.");
export type UpdateInput = z.infer<typeof updateInputSchema>;
