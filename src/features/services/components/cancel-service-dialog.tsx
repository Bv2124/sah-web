"use client";

import { useRef, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, useWatch } from "react-hook-form";
import { Field, describedBy } from "@/components/common/field";
import { NativeSelect } from "@/components/common/native-select";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { splitFieldErrors } from "@/lib/form-errors";
import { useAction } from "@/lib/use-action";
import type { CancelPreview, Meta } from "@/types/api";
import { cancelPreviewAction, cancelServiceAction } from "../actions";
import { previewLines } from "../cancel-preview";
import { cancelSchema, type CancelValues } from "../schemas";

const FIELDS = ["cancelReason", "cancelNote"] as const;

type Preview = { state: "loading" } | { state: "ready"; preview: CancelPreview } | { state: "failed"; message: string };

/**
 * Cancel a service with one of the reasons from GET /api/meta (and a note when the reason needs one). Before staff
 * confirm, the API says what it would cost and refund (cancel-preview); it is asked again when the reason or the
 * "Charge the cancellation fee" box changes. Staff cancels are free unless that box is ticked.
 */
export function CancelServiceDialog({ serviceId, code, cancelReasons }: { serviceId: string; code: string; cancelReasons: Meta["cancelReasons"] }) {
  const [open, setOpen] = useState(false);
  const [formMessage, setFormMessage] = useState<string | null>(null);
  const [preview, setPreview] = useState<Preview | null>(null);
  const latest = useRef(0);
  const { run, pending } = useAction();
  const {
    register,
    control,
    handleSubmit,
    setError,
    reset,
    setValue,
    formState: { errors },
  } = useForm<CancelValues>({ resolver: zodResolver(cancelSchema), defaultValues: { cancelReason: "", cancelNote: "", applyFee: false } });
  const chosen = useWatch({ control, name: "cancelReason" });
  const chargeFee = useWatch({ control, name: "applyFee" }) === true;
  const reason = cancelReasons.find((option) => option.value === chosen);

  const reasonField = register("cancelReason");

  /** Asks the API what cancelling would cost with this reason and fee choice; an older answer that arrives late is dropped. */
  async function loadPreview(reasonValue: string, applyFee: boolean) {
    const ask = ++latest.current;
    setPreview({ state: "loading" });
    let result: Awaited<ReturnType<typeof cancelPreviewAction>>;
    try {
      result = await cancelPreviewAction(serviceId, { ...(reasonValue ? { reason: reasonValue } : {}), ...(applyFee ? { applyFee: true } : {}) });
    } catch {
      result = { ok: false, error: { code: "REQUEST_FAILED", message: "We couldn't check the cancellation fee. Please try again." } };
    }
    if (ask !== latest.current) return;
    setPreview(result.ok ? { state: "ready", preview: result.data } : { state: "failed", message: result.error.message });
  }

  async function onSubmit(values: CancelValues) {
    setFormMessage(null);
    if (reason?.noteRequired && !values.cancelNote) {
      setError("cancelNote", { message: "Add a short note for this reason." });
      return;
    }
    const result = await run(() => cancelServiceAction(serviceId, { ...values, applyFee: values.applyFee === true }), {
      success: `${code} is cancelled. The client and the team have been told.`,
    });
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
        latest.current += 1; // forget a preview still on its way
        setPreview(null);
        if (next) void loadPreview("", false);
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
            <NativeSelect
              {...describedBy("cancelReason", { error: errors.cancelReason?.message })}
              {...reasonField}
              onChange={(event) => {
                void reasonField.onChange(event);
                void loadPreview(event.target.value, chargeFee);
              }}
            >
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
          <div className="flex items-start gap-2">
            <Checkbox
              id="cancel-apply-fee"
              checked={chargeFee}
              disabled={pending}
              aria-describedby="cancel-apply-fee-hint"
              onCheckedChange={(checked) => {
                const next = checked === true;
                setValue("applyFee", next);
                void loadPreview(chosen, next);
              }}
            />
            <div className="space-y-1">
              <Label htmlFor="cancel-apply-fee">Charge the cancellation fee</Label>
              <p id="cancel-apply-fee-hint" className="text-sm text-muted-foreground">
                Cancelling for the client’s reason after a technician was assigned normally carries a fee; untick to waive it.
              </p>
            </div>
          </div>
          <FeePreview preview={preview} />
          <DialogFooter>
            <Button type="button" variant="outline" disabled={pending} onClick={() => setOpen(false)}>
              Keep the service
            </Button>
            <Button type="submit" variant="destructive" disabled={pending || preview?.state === "loading"}>
              {pending ? "Cancelling…" : "Cancel the service"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** What cancelling would cost and refund, as the API worded it, plus the amounts in rupees. */
function FeePreview({ preview }: { preview: Preview | null }) {
  if (!preview) return null;
  if (preview.state === "loading") {
    return (
      <p role="status" className="rounded-lg border border-dashed p-3 text-sm text-muted-foreground">
        Checking the cancellation fee…
      </p>
    );
  }
  if (preview.state === "failed") {
    return (
      <Alert variant="destructive" role="alert">
        <AlertDescription>{preview.message}</AlertDescription>
      </Alert>
    );
  }
  const lines = previewLines(preview.preview);
  return (
    <div role="status" className="space-y-1 rounded-lg border bg-muted/40 p-3 text-sm">
      <p className="font-medium">{lines.message}</p>
      <p>{lines.fee}</p>
      {lines.refund ? <p>{lines.refund}</p> : null}
      {lines.freeUntil ? <p className="text-muted-foreground">{lines.freeUntil}</p> : null}
    </div>
  );
}
