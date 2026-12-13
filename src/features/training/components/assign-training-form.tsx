"use client";

import { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { Field, describedBy } from "@/components/common/field";
import { NativeSelect } from "@/components/common/native-select";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatDuration } from "@/lib/format";
import { splitFieldErrors } from "@/lib/form-errors";
import { useAction } from "@/lib/use-action";
import type { TrainingModule } from "@/types/api";
import { assignTrainingAction } from "../actions";
import { assignSchema, type AssignValues } from "../schemas";

// Only fields this form shows. The trainee has no input here, so an API message about the trainee (e.g. their account
// was just turned off) must fall through to the message at the top of the form instead of disappearing.
export const FIELDS = ["moduleId", "scheduledFor"] as const;

/** Give a trainee a training on a date and time (India time). They are told straight away. */
export function AssignTrainingForm({ traineeId, modules }: { traineeId: string; modules: TrainingModule[] }) {
  const [formMessage, setFormMessage] = useState<string | null>(null);
  const { run, pending } = useAction();
  const {
    register,
    handleSubmit,
    setError,
    reset,
    formState: { errors },
  } = useForm<AssignValues>({ resolver: zodResolver(assignSchema), defaultValues: { traineeId, moduleId: "", scheduledFor: "" } });

  async function onSubmit(values: AssignValues) {
    setFormMessage(null);
    const result = await run(() => assignTrainingAction(values), { success: "Training scheduled. We've told them." });
    if (result.ok) {
      reset({ traineeId, moduleId: "", scheduledFor: "" });
      return;
    }
    const { fields, formMessage: message } = splitFieldErrors(result.error, FIELDS);
    for (const [name, text] of Object.entries(fields)) setError(name as (typeof FIELDS)[number], { message: text });
    setFormMessage(message);
  }

  if (modules.length === 0) {
    return <p className="text-sm text-muted-foreground">There is no other training to give. Add one on the Training page.</p>;
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
      <h3 className="font-medium">Give a training</h3>
      {formMessage ? (
        <Alert variant="destructive" role="alert">
          <AlertDescription>{formMessage}</AlertDescription>
        </Alert>
      ) : null}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field name="moduleId" label="Training" error={errors.moduleId?.message}>
          <NativeSelect {...describedBy("moduleId", { error: errors.moduleId?.message })} {...register("moduleId")}>
            <option value="">Choose a training</option>
            {modules.map((module) => (
              <option key={module.id} value={module.id}>
                {module.title} ({formatDuration(module.durationMinutes)})
              </option>
            ))}
          </NativeSelect>
        </Field>
        <Field name="scheduledFor" label="Date and time" hint="India time." error={errors.scheduledFor?.message}>
          <Input type="datetime-local" {...describedBy("scheduledFor", { hint: true, error: errors.scheduledFor?.message })} {...register("scheduledFor")} />
        </Field>
      </div>
      <Button type="submit" disabled={pending}>
        {pending ? "Scheduling…" : "Schedule training"}
      </Button>
    </form>
  );
}
