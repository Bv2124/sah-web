"use client";

import { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, useWatch } from "react-hook-form";
import { Field, describedBy } from "@/components/common/field";
import { NativeSelect } from "@/components/common/native-select";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { splitFieldErrors } from "@/lib/form-errors";
import { useAction } from "@/lib/use-action";
import type { Meta } from "@/types/api";
import { cancelServiceAction } from "../actions";
import { cancelSchema, type CancelValues } from "../schemas";

const FIELDS = ["cancelReason", "cancelNote"] as const;

/** Cancel a service with one of the reasons from GET /api/meta (and a note when the reason needs one). */
export function CancelServiceDialog({ serviceId, code, cancelReasons }: { serviceId: string; code: string; cancelReasons: Meta["cancelReasons"] }) {
  const [open, setOpen] = useState(false);
  const [formMessage, setFormMessage] = useState<string | null>(null);
  const { run, pending } = useAction();
  const {
    register,
    control,
    handleSubmit,
    setError,
    reset,
    formState: { errors },
  } = useForm<CancelValues>({ resolver: zodResolver(cancelSchema), defaultValues: { cancelReason: "", cancelNote: "" } });
  const chosen = useWatch({ control, name: "cancelReason" });
  const reason = cancelReasons.find((option) => option.value === chosen);

  async function onSubmit(values: CancelValues) {
    setFormMessage(null);
    if (reason?.noteRequired && !values.cancelNote) {
      setError("cancelNote", { message: "Add a short note for this reason." });
      return;
    }
    const result = await run(() => cancelServiceAction(serviceId, values), { success: `${code} is cancelled. The client and the team have been told.` });
    if (result.ok) {
      setOpen(false);
      return;
    }
    const { fields, formMessage: message } = splitFieldErrors(result.error, FIELDS);
    for (const [name, text] of Object.entries(fields)) setError(name as (typeof FIELDS)[number], { message: text });
    setFormMessage(message);
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (pending) return;
        setOpen(next);
        setFormMessage(null);
        reset();
      }}
    >
      <DialogTrigger asChild>
        <Button variant="destructive">Cancel service</Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Cancel {code}?</DialogTitle>
          <DialogDescription>
            The client and everyone on the service are told. If the client has paid, the payment is marked “Refund pending” so it can be refunded.
            This can’t be undone.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
          {formMessage ? (
            <Alert variant="destructive" role="alert">
              <AlertDescription>{formMessage}</AlertDescription>
            </Alert>
          ) : null}
          <Field name="cancelReason" label="Reason" error={errors.cancelReason?.message}>
            <NativeSelect {...describedBy("cancelReason", { error: errors.cancelReason?.message })} {...register("cancelReason")}>
              <option value="">Choose a reason</option>
              {cancelReasons.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </NativeSelect>
          </Field>
          <Field name="cancelNote" label={reason?.noteRequired ? "Note" : "Note (optional)"} error={errors.cancelNote?.message}>
            <Textarea rows={3} maxLength={500} {...describedBy("cancelNote", { error: errors.cancelNote?.message })} {...register("cancelNote")} />
          </Field>
          <DialogFooter>
            <Button type="button" variant="outline" disabled={pending} onClick={() => setOpen(false)}>
              Keep the service
            </Button>
            <Button type="submit" variant="destructive" disabled={pending}>
              {pending ? "Cancelling…" : "Cancel the service"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
