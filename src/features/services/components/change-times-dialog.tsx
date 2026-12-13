"use client";

import { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { Clock } from "lucide-react";
import { Controller, useForm } from "react-hook-form";
import { Field, describedBy, fieldIds } from "@/components/common/field";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { splitFieldErrors } from "@/lib/form-errors";
import { useAction } from "@/lib/use-action";
import { cn } from "@/lib/utils";
import type { Meta, ServiceDetail } from "@/types/api";
import { changeTimesAction } from "../actions";
import { bookingWindowHint, startIsFixed, timesOf } from "../booking";
import { changeTimesSchema, type ChangeTimesValues } from "../schemas";

const FIELDS = ["serviceDate", "startTime", "endTime", "overnight", "extensionApproved"] as const;

/**
 * "Change times": move a visit, approve a longer one, or stretch one that is running. The API runs the booking rules
 * again, checks that everyone on the service is free, and re-prices a payment that hasn't been made yet.
 */
export function ChangeTimesDialog({
  service,
  bookingWindow,
}: {
  service: Pick<ServiceDetail, "id" | "status" | "startAt" | "endAt" | "overnight" | "extensionApproved">;
  bookingWindow: Meta["bookingWindow"];
}) {
  const [open, setOpen] = useState(false);
  const [formMessage, setFormMessage] = useState<string | null>(null);
  const { run, pending } = useAction();
  const fixedStart = startIsFixed(service.status);
  const {
    register,
    control,
    handleSubmit,
    setError,
    reset,
    formState: { errors },
  } = useForm<ChangeTimesValues>({ resolver: zodResolver(changeTimesSchema), defaultValues: timesOf(service) });

  async function onSubmit(values: ChangeTimesValues) {
    setFormMessage(null);
    const result = await run(() => changeTimesAction(service.id, values), { success: "Times changed. Everyone on the service has been told." });
    if (result.ok) {
      setOpen(false);
      return;
    }
    const { fields, formMessage: message } = splitFieldErrors(result.error, FIELDS);
    for (const [name, text] of Object.entries(fields)) setError(name as (typeof FIELDS)[number], { message: text });
    setFormMessage(message);
  }

  const switchIds = (name: "overnight" | "extensionApproved") => fieldIds(name);

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (pending) return;
        setOpen(next);
        setFormMessage(null);
        reset(timesOf(service)); // start from the service as it is now
      }}
    >
      <DialogTrigger asChild>
        <Button variant="outline">
          <Clock aria-hidden />
          Change times
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Change times</DialogTitle>
          <DialogDescription>
            {fixedStart ? "This service has started, so only the end can change. " : ""}
            {bookingWindowHint(bookingWindow)} If the client hasn’t paid yet, the price follows the new times.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
          {formMessage ? (
            <Alert variant="destructive" role="alert">
              <AlertDescription>{formMessage}</AlertDescription>
            </Alert>
          ) : null}
          <div className="grid gap-4 sm:grid-cols-3">
            <Field name="serviceDate" label="Date" error={errors.serviceDate?.message}>
              <Input
                type="date"
                readOnly={fixedStart}
                className={cn(fixedStart && "bg-muted")}
                {...describedBy("serviceDate", { error: errors.serviceDate?.message })}
                {...register("serviceDate")}
              />
            </Field>
            <Field name="startTime" label="Start time" error={errors.startTime?.message}>
              <Input
                type="time"
                step={300}
                readOnly={fixedStart}
                className={cn(fixedStart && "bg-muted")}
                {...describedBy("startTime", { error: errors.startTime?.message })}
                {...register("startTime")}
              />
            </Field>
            <Field name="endTime" label="End time" error={errors.endTime?.message}>
              <Input type="time" step={300} {...describedBy("endTime", { error: errors.endTime?.message })} {...register("endTime")} />
            </Field>
          </div>
          {(["overnight", "extensionApproved"] as const).map((name) => (
            <div key={name} className="space-y-1">
              <div className="flex items-center gap-3">
                <Controller
                  control={control}
                  name={name}
                  render={({ field }) => (
                    <Switch
                      checked={field.value}
                      onCheckedChange={field.onChange}
                      onBlur={field.onBlur}
                      {...describedBy(name, { error: errors[name]?.message })}
                    />
                  )}
                />
                <Label htmlFor={switchIds(name).input}>{name === "overnight" ? "Overnight visit" : "Approve a longer visit"}</Label>
              </div>
              {errors[name] ? (
                <p id={switchIds(name).error} role="alert" className="text-sm text-destructive">
                  {errors[name]?.message}
                </p>
              ) : null}
            </div>
          ))}
          <DialogFooter>
            <Button type="button" variant="outline" disabled={pending} onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={pending}>
              {pending ? "Saving…" : "Save new times"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
