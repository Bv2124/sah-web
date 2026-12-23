"use client";

import { useState, type ReactNode } from "react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import type { ActionResult } from "@/lib/action";
import { dialogMessage } from "@/lib/form-errors";
import { useAction } from "@/lib/use-action";

/**
 * "Are you sure?" before something that matters (turning an account off, promoting someone). The dialog stays open
 * when the API refuses, and shows its message – "Asha leads 1 service that isn't finished yet…" – right there.
 */
export function ConfirmDialog({
  trigger,
  title,
  description,
  confirmLabel,
  destructive = false,
  success,
  action,
}: {
  trigger: ReactNode;
  title: string;
  description: ReactNode;
  confirmLabel: string;
  /** Heart-red button: for things that switch something off. */
  destructive?: boolean;
  /** The toast shown when it worked. */
  success: string;
  action: () => Promise<ActionResult<unknown>>;
}) {
  const [open, setOpen] = useState(false);
  const [problem, setProblem] = useState<{ message: string; reasons?: string[] } | null>(null);
  const { run, pending } = useAction();

  async function confirm() {
    setProblem(null);
    const result = await run(action, { success });
    if (result.ok) setOpen(false);
    // A field message ("Keep at least one administrator switched on.") says more than "Please check the highlighted
    // details." – a dialog has no fields to highlight, so it is shown instead.
    else setProblem({ message: dialogMessage(result.error), ...(result.error.reasons ? { reasons: result.error.reasons } : {}) });
  }

  return (
    <AlertDialog
      open={open}
      onOpenChange={(next) => {
        if (pending) return; // don't close in the middle of saving
        setOpen(next);
        if (!next) setProblem(null);
      }}
    >
      <AlertDialogTrigger asChild>{trigger}</AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription asChild>
            <div>{description}</div>
          </AlertDialogDescription>
        </AlertDialogHeader>
        {problem ? (
          <Alert variant="destructive" role="alert">
            <AlertDescription>
              <p>{problem.message}</p>
              {problem.reasons ? (
                <ul className="mt-2 list-disc space-y-1 pl-5">
                  {problem.reasons.map((reason) => (
                    <li key={reason}>{reason}</li>
                  ))}
                </ul>
              ) : null}
            </AlertDescription>
          </Alert>
        ) : null}
        <AlertDialogFooter>
          <AlertDialogCancel disabled={pending}>Not now</AlertDialogCancel>
          <Button type="button" variant={destructive ? "destructive" : "default"} disabled={pending} onClick={confirm}>
            {pending ? "Working…" : confirmLabel}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
