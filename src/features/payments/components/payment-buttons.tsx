"use client";

import { Banknote, HandCoins, Undo2 } from "lucide-react";
import { ConfirmDialog } from "@/components/common/confirm-dialog";
import { Button } from "@/components/ui/button";
import { formatRupees } from "@/lib/format";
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

export function MarkRefundedButton({ serviceId, code, amountPaise, size = "default" }: { serviceId: string; code: string; amountPaise: number; size?: Size }) {
  return (
    <ConfirmDialog
      trigger={
        <Button size={size} variant="outline">
          <Undo2 aria-hidden />
          Mark refund as sent
        </Button>
      }
      title={`Mark the refund of ${formatRupees(amountPaise)} for ${code} as sent?`}
      description="S@H doesn’t send the money – do this after the refund has been made. The client is told."
      confirmLabel="Mark as refunded"
      success={`Refund recorded for ${code}.`}
      action={() => markRefundedAction(serviceId)}
    />
  );
}

export function MarkPayoutPaidButton({ payoutId, technician, code, amountPaise, size = "default" }: { payoutId: string; technician: string; code: string; amountPaise: number; size?: Size }) {
  return (
    <ConfirmDialog
      trigger={
        <Button size={size} variant="outline">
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
