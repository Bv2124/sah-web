"use client";

import { ConfirmDialog } from "@/components/common/confirm-dialog";
import { Button } from "@/components/ui/button";
import { completeTrainingAction } from "../actions";

export function CompleteTrainingButton({ assignmentId, title }: { assignmentId: string; title: string }) {
  return (
    <ConfirmDialog
      title={`Mark "${title}" as done?`}
      description={<p>This is final – a completed training can’t be changed back.</p>}
      confirmLabel="Mark as done"
      success="Marked as done."
      action={() => completeTrainingAction(assignmentId)}
      trigger={
        <Button variant="outline" size="sm" aria-label={`Mark as done: ${title}`}>
          Mark as done
        </Button>
      }
    />
  );
}
