"use client";

import { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, useWatch } from "react-hook-form";
import { Field, describedBy } from "@/components/common/field";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatDuration } from "@/lib/format";
import { splitFieldErrors } from "@/lib/form-errors";
import { useAction } from "@/lib/use-action";
import type { SchedulingSettings } from "@/types/api";
import { saveSchedulingAction } from "../actions";
import { schedulingSchema, type SchedulingFormValues, type SchedulingValues } from "../schemas";

export const FIELDS = ["minGapMinutes", "overnightCooldownMinutes"] as const;

/** "= 2 h" next to what was typed, so 120 and 2 hours are never mixed up. Nothing while it isn't a number. */
function inWords(value: unknown): string | undefined {
  if (typeof value !== "string" && typeof value !== "number") return undefined;
  if (value === "") return undefined;
  const minutes = Number(value);
  return Number.isFinite(minutes) && minutes >= 0 ? `That is ${minutes === 0 ? "no rest" : formatDuration(minutes)}.` : undefined;
}

/** The rest rules: time between a technician's services, and the longer rest after an overnight one. */
export function SchedulingForm({ settings }: { settings: SchedulingSettings }) {
  const [formMessage, setFormMessage] = useState<string | null>(null);
  const { run, pending } = useAction();
  const {
    register,
    handleSubmit,
    setError,
    reset,
    control,
    formState: { errors, isDirty },
  } = useForm<SchedulingFormValues, unknown, SchedulingValues>({
    resolver: zodResolver(schedulingSchema),
    defaultValues: { minGapMinutes: settings.minGapMinutes, overnightCooldownMinutes: settings.overnightCooldownMinutes },
  });
  const gap = useWatch({ control, name: "minGapMinutes" });
  const cooldown = useWatch({ control, name: "overnightCooldownMinutes" });

  async function onSubmit(values: SchedulingValues) {
    setFormMessage(null);
    const result = await run(() => saveSchedulingAction(values), {
      success: "Saved. It applies to assignments from now on; services already assigned are not changed.",
    });
    if (result.ok) {
      reset({ minGapMinutes: result.data.minGapMinutes, overnightCooldownMinutes: result.data.overnightCooldownMinutes });
      return;
    }
    const { fields, formMessage: message } = splitFieldErrors(result.error, FIELDS);
    for (const [name, text] of Object.entries(fields)) setError(name as (typeof FIELDS)[number], { message: text });
    setFormMessage(message);
  }

  const { defaults } = settings;
  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
      {formMessage ? (
        <Alert variant="destructive" role="alert">
          <AlertDescription>{formMessage}</AlertDescription>
        </Alert>
      ) : null}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field
          name="minGapMinutes"
          label="Least time between two services (minutes)"
          hint={`${inWords(gap) ?? "Counted from the end of one service to the start of the next."} Standard: ${defaults.minGapMinutes} (${formatDuration(defaults.minGapMinutes)}).`}
          error={errors.minGapMinutes?.message}
        >
          <Input inputMode="numeric" {...describedBy("minGapMinutes", { hint: true, error: errors.minGapMinutes?.message })} {...register("minGapMinutes")} />
        </Field>
        <Field
          name="overnightCooldownMinutes"
          label="Rest after an overnight service (minutes)"
          hint={`${inWords(cooldown) ?? "After a sleepover or an active overnight service."} Standard: ${defaults.overnightCooldownMinutes} (${formatDuration(defaults.overnightCooldownMinutes)}).`}
          error={errors.overnightCooldownMinutes?.message}
        >
          <Input
            inputMode="numeric"
            {...describedBy("overnightCooldownMinutes", { hint: true, error: errors.overnightCooldownMinutes?.message })}
            {...register("overnightCooldownMinutes")}
          />
        </Field>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={pending || !isDirty}>
          {pending ? "Saving…" : "Save"}
        </Button>
        <Button
          type="button"
          variant="outline"
          disabled={pending}
          onClick={() => reset({ minGapMinutes: defaults.minGapMinutes, overnightCooldownMinutes: defaults.overnightCooldownMinutes }, { keepDefaultValues: true })}
        >
          Use the standard numbers
        </Button>
      </div>
    </form>
  );
}
