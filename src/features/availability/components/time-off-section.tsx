"use client";

import { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { ConfirmDialog } from "@/components/common/confirm-dialog";
import { Field, describedBy } from "@/components/common/field";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatRange } from "@/lib/format";
import { splitFieldErrors } from "@/lib/form-errors";
import { useAction } from "@/lib/use-action";
import type { TimeOffItem } from "@/types/api";
import { addTimeOffAction, removeTimeOffAction } from "../actions";
import { timeOffSchema, type TimeOffValues } from "../schemas";

const FIELDS = ["startAt", "endAt", "note"] as const;

/** Time off: days or hours a person can't work. Staff can't put it over a service the person already has – the API says which one. */
export function TimeOffSection({ personId, personName, timeOff }: { personId: string; personName: string; timeOff: TimeOffItem[] }) {
  const [formMessage, setFormMessage] = useState<string | null>(null);
  const { run, pending } = useAction();
  const {
    register,
    handleSubmit,
    setError,
    reset,
    formState: { errors },
  } = useForm<TimeOffValues>({ resolver: zodResolver(timeOffSchema), defaultValues: { startAt: "", endAt: "", note: "" } });

  async function onSubmit(values: TimeOffValues) {
    setFormMessage(null);
    const result = await run(() => addTimeOffAction(personId, values), { success: "Time off added." });
    if (result.ok) {
      reset({ startAt: "", endAt: "", note: "" });
      return;
    }
    const { fields, formMessage: message } = splitFieldErrors(result.error, FIELDS);
    for (const [name, text] of Object.entries(fields)) setError(name as (typeof FIELDS)[number], { message: text });
    setFormMessage(message);
  }

  return (
    <div className="space-y-6">
      {timeOff.length === 0 ? (
        <p className="text-sm text-muted-foreground">No time off is set.</p>
      ) : (
        <ul className="divide-y rounded-md border">
          {timeOff.map((item) => (
            <li key={item.id} className="flex items-center justify-between gap-3 px-4 py-3">
              <span>
                <span className="font-medium">{formatRange(item.startAt, item.endAt)}</span>
                {item.note ? <span className="text-muted-foreground"> · {item.note}</span> : null}
              </span>
              <ConfirmDialog
                trigger={
                  <Button type="button" variant="ghost" size="sm">
                    Remove
                    <span className="sr-only"> time off {formatRange(item.startAt, item.endAt)}</span>
                  </Button>
                }
                title="Remove this time off?"
                description={`${personName} can be given services at ${formatRange(item.startAt, item.endAt)} again.`}
                confirmLabel="Remove time off"
                destructive
                success="Time off removed."
                action={() => removeTimeOffAction(personId, item.id)}
              />
            </li>
          ))}
        </ul>
      )}

      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
        <h3 className="font-medium">Add time off</h3>
        {formMessage ? (
          <Alert variant="destructive" role="alert">
            <AlertDescription>{formMessage}</AlertDescription>
          </Alert>
        ) : null}
        <div className="grid gap-4 sm:grid-cols-2">
          <Field name="startAt" label="From" hint="India time." error={errors.startAt?.message}>
            <Input type="datetime-local" {...describedBy("startAt", { hint: true, error: errors.startAt?.message })} {...register("startAt")} />
          </Field>
          <Field name="endAt" label="Until" hint="India time." error={errors.endAt?.message}>
            <Input type="datetime-local" {...describedBy("endAt", { hint: true, error: errors.endAt?.message })} {...register("endAt")} />
          </Field>
        </div>
        <Field name="note" label="Note (optional)" error={errors.note?.message}>
          <Input {...describedBy("note", { error: errors.note?.message })} {...register("note")} />
        </Field>
        <Button type="submit" disabled={pending}>
          {pending ? "Adding…" : "Add time off"}
        </Button>
      </form>
    </div>
  );
}
