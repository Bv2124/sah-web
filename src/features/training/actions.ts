"use server";

import { apiPatch, apiPost } from "@/lib/api";
import { failed, type ActionResult } from "@/lib/action";
import { invalidInput, runAction } from "@/lib/actions";
import { instantFromLocalInput } from "@/lib/format";
import { requireStaff } from "@/lib/session";
import type { TrainingItem, TrainingModule } from "@/types/api";
import { assignSchema, idSchema, moduleSchema, moduleUpdateSchema } from "./schemas";

// See features/people/actions.ts: every action checks who is asking and what was sent, then lets the API decide.

export async function createModuleAction(input: unknown): Promise<ActionResult<TrainingModule>> {
  await requireStaff();
  const parsed = moduleSchema.safeParse(input);
  if (!parsed.success) return invalidInput(parsed.error);
  return runAction(() => apiPost<TrainingModule>("/training/modules", parsed.data));
}

/** Edits a module or switches it on or off (modules are never deleted – trainees' history keeps pointing at them). */
export async function updateModuleAction(id: unknown, input: unknown): Promise<ActionResult<TrainingModule>> {
  await requireStaff();
  const moduleId = idSchema.safeParse(id);
  const changes = moduleUpdateSchema.safeParse(input);
  if (!moduleId.success) return invalidInput(moduleId.error);
  if (!changes.success) return invalidInput(changes.error);
  return runAction(() => apiPatch<TrainingModule>(`/training/modules/${encodeURIComponent(moduleId.data)}`, changes.data));
}

/** Gives a trainee a training on a date. The time is typed as India time and sent with its offset. */
export async function assignTrainingAction(input: unknown): Promise<ActionResult<TrainingItem>> {
  await requireStaff();
  const parsed = assignSchema.safeParse(input);
  if (!parsed.success) return invalidInput(parsed.error);
  const scheduledFor = instantFromLocalInput(parsed.data.scheduledFor);
  if (!scheduledFor) return failed("VALIDATION_ERROR", "Please check the highlighted details.", { scheduledFor: "Choose a date and time." });
  return runAction(() => apiPost<TrainingItem>("/training/assignments", { ...parsed.data, scheduledFor }));
}

/** Marks a training as done. Final: it can't be undone. */
export async function completeTrainingAction(id: unknown): Promise<ActionResult<TrainingItem>> {
  await requireStaff();
  const assignmentId = idSchema.safeParse(id);
  if (!assignmentId.success) return invalidInput(assignmentId.error);
  return runAction(() => apiPost<TrainingItem>(`/training/assignments/${encodeURIComponent(assignmentId.data)}/complete`));
}
