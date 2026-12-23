"use client";

import { useState } from "react";
import { Banknote, HandCoins, Undo2 } from "lucide-react";
import { ConfirmDialog } from "@/components/common/confirm-dialog";
import { Field, describedBy } from "@/components/common/field";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { formatRupees } from "@/lib/format";
import { dialogMessage } from "@/lib/form-errors";
import { useAction } from "@/lib/use-action";
import { markCashAction, markPayoutPaidAction, markRefundedAction } from "../actions";

// The three things staff record by hand. Show a button only when the API's canMarkCash / canMarkRefunded /
// canMarkPaid says so; each asks first, because the client or technician is told straight away.

type Size = "sm" | "default";

export function MarkCashButton({ serviceId, code, amountPaise, size = "default" }: { serviceId: string; code: string; amountPaise: number; size?: Size }) {
  return (
    <ConfirmDialog
      trigger={
        <Button size={size} variant="outline">
          <Banknote aria-hidden />
          Record cash payment
        </Button>
      }
      title={`Record a cash payment of ${formatRupees(amountPaise)} for ${code}?`}
      description="Only do this once you have the money. The payment becomes Paid and the client sees it in their app."
      confirmLabel="Record cash payment"
      success={`Cash payment recorded for ${code}.`}
      action={() => markCashAction(serviceId)}
    />
  );
}

/** Longest reference the API keeps. */
export const REFUND_REFERENCE_MAX = 100;

/**
 * "Mark refund as sent": a small dialog, because staff can note the UPI or bank reference of the refund they made
 * (optional). `amountPaise` is what goes back to the client – the refund amount when the API gave one.
 */
export function MarkRefundedButton({ serviceId, code, amountPaise, size = "default" }: { serviceId: string; code: string; amountPaise: number; size?: Size }) {
  const [open, setOpen] = useState(false);
  const [reference, setReference] = useState("");
  const [problem, setProblem] = useState<string | null>(null);
  const { run, pending } = useAction();

  async function confirm() {
    setProblem(null);
    const result = await run(() => markRefundedAction(serviceId, reference), { success: `Refund recorded for ${code}.` });
    if (result.ok) {
      setOpen(false);
      setReference("");
      return;
    }
    // The reference is the dialog's only field, so its message is shown with the others, at the top.
    setProblem(dialogMessage(result.error));
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (pending) return;
        setOpen(next);
        setProblem(null);
        if (!next) setReference("");
      }}
    >
      <DialogTrigger asChild>
        <Button size={size} variant="outline">
          <Undo2 aria-hidden />
          Mark refund as sent
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Mark the refund of {formatRupees(amountPaise)} for {code} as sent?</DialogTitle>
          <DialogDescription>S@H doesn’t send the money – do this after the refund has been made. The client is told.</DialogDescription>
        </DialogHeader>
        <form
          noValidate
          className="space-y-4"
          onSubmit={(event) => {
            event.preventDefault();
            void confirm();
          }}
        >
          {problem ? (
            <Alert variant="destructive" role="alert">
              <AlertDescription>{problem}</AlertDescription>
            </Alert>
          ) : null}
          <Field name="refund-reference" label="Reference (UPI/bank ref, optional)" hint="Kept with the payment so you can find the refund later.">
            <Input
              value={reference}
              maxLength={REFUND_REFERENCE_MAX}
              autoComplete="off"
              onChange={(event) => setReference(event.target.value)}
              {...describedBy("refund-reference", { hint: true })}
            />
          </Field>
          <DialogFooter>
            <Button type="button" variant="outline" disabled={pending} onClick={() => setOpen(false)}>
              Not now
            </Button>
            <Button type="submit" disabled={pending}>
              {pending ? "Working…" : "Mark as refunded"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** `disabled` while the API says it can't be marked paid yet (`canMarkPaid` false – the client's payment isn't in). */
export function MarkPayoutPaidButton({
  payoutId,
  technician,
  code,
  amountPaise,
  size = "default",
  disabled = false,
}: {
  payoutId: string;
  technician: string;
  code: string;
  amountPaise: number;
  size?: Size;
  disabled?: boolean;
}) {
  return (
    <ConfirmDialog
      trigger={
        <Button size={size} variant="outline" disabled={disabled}>
          <HandCoins aria-hidden />
          Mark paid
        </Button>
      }
      title={`Mark ${formatRupees(amountPaise)} to ${technician} as paid?`}
      description={`Their share for ${code}. S@H doesn’t send the money – do this after paying them. They are told.`}
      confirmLabel="Mark as paid"
      success={`Payout to ${technician} marked as paid.`}
      action={() => markPayoutPaidAction(payoutId)}
    />
  );
}
