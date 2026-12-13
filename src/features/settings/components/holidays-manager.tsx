"use client";

import { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/common/confirm-dialog";
import { Field, describedBy } from "@/components/common/field";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatDay, todayInIndia } from "@/lib/format";
import { splitFieldErrors } from "@/lib/form-errors";
import { useAction } from "@/lib/use-action";
import type { Holiday } from "@/types/api";
import { addHolidayAction, removeHolidayAction } from "../actions";
import { holidaySchema, type HolidayValues } from "../schemas";

export const FIELDS = ["date", "name"] as const;

/** "2026-12-25" as "Fri 25 Dec" without letting the browser's own time zone move the day. */
const dayWords = (date: string) => formatDay(`${date}T12:00:00+05:30`);

/** Company holidays: nobody can be assigned to a service on these days. Add one, or remove one that is listed. */
export function HolidaysManager({ holidays }: { holidays: Holiday[] }) {
  const [formMessage, setFormMessage] = useState<string | null>(null);
  const { run, pending } = useAction();
  const {
    register,
    handleSubmit,
    setError,
    reset,
    formState: { errors },
  } = useForm<HolidayValues>({ resolver: zodResolver(holidaySchema), defaultValues: { date: "", name: "" } });

  async function onSubmit(values: HolidayValues) {
    setFormMessage(null);
    const result = await run(() => addHolidayAction(values), { success: "Holiday added." });
    if (result.ok) {
      reset({ date: "", name: "" });
      const { servicesOnThatDay } = result.data;
      if (servicesOnThatDay > 0) {
        toast.warning(
          `${servicesOnThatDay} ${servicesOnThatDay === 1 ? "service is" : "services are"} already booked on that day. They stay as they are – move them from the Services page if needed.`,
        );
      }
      return;
    }
    const { fields, formMessage: message } = splitFieldErrors(result.error, FIELDS);
    for (const [name, text] of Object.entries(fields)) setError(name as (typeof FIELDS)[number], { message: text });
    setFormMessage(message);
  }

  return (
    <div className="space-y-6">
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
        {formMessage ? (
          <Alert variant="destructive" role="alert">
            <AlertDescription>{formMessage}</AlertDescription>
          </Alert>
        ) : null}
        <div className="grid gap-4 sm:grid-cols-[12rem_1fr_auto] sm:items-start">
          <Field name="date" label="Day" error={errors.date?.message}>
            <Input type="date" min={todayInIndia()} {...describedBy("date", { error: errors.date?.message })} {...register("date")} />
          </Field>
          <Field name="name" label="Name" hint="For example: Diwali, or Founders' day." error={errors.name?.message}>
            <Input {...describedBy("name", { hint: true, error: errors.name?.message })} {...register("name")} />
          </Field>
          <Button type="submit" disabled={pending} className="sm:mt-8">
            {pending ? "Adding…" : "Add holiday"}
          </Button>
        </div>
      </form>

      {holidays.length === 0 ? (
        <p className="text-sm text-muted-foreground">No holidays are set. Technicians can be assigned any day.</p>
      ) : (
        <ul className="divide-y rounded-md border">
          {holidays.map((holiday) => (
            <li key={holiday.id} className="flex items-center justify-between gap-3 px-4 py-3">
              <span>
                <span className="font-medium">{dayWords(holiday.date)}</span>
                <span className="text-muted-foreground"> · {holiday.name}</span>
              </span>
              <ConfirmDialog
                trigger={
                  <Button type="button" variant="ghost" size="sm">
                    Remove
                    <span className="sr-only"> {holiday.name}</span>
                  </Button>
                }
                title="Remove this holiday?"
                description={`${dayWords(holiday.date)} (${holiday.name}) will be an ordinary working day again.`}
                confirmLabel="Remove holiday"
                destructive
                success="Holiday removed."
                action={() => removeHolidayAction(holiday.id)}
              />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
