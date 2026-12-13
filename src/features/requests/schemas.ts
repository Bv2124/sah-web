import { z } from "zod";

// What approving or declining a request accepts. The API checks it all again (who may answer, whether the request is
// still waiting, whether the chosen co-technician is free) and answers in words.

export const idSchema = z.string().min(1).max(64);

const note = z.string().trim().max(300, "Use 300 characters or fewer.").optional();

/** Approve: a co-technician request also needs the person to add (the API refuses it without one). */
export const approveSchema = z.object({ note, userId: idSchema.optional() });
export type ApproveValues = z.infer<typeof approveSchema>;

export const declineSchema = z.object({ note });
export type DeclineValues = z.infer<typeof declineSchema>;

/** Leaves out an empty note, so "no note" is never saved as "". */
export function withoutEmptyNote<T extends { note?: string | undefined }>(values: T): T {
  const { note: text, ...rest } = values;
  return (text ? { ...rest, note: text } : rest) as T;
}
