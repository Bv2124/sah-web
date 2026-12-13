"use client";

import { ConfirmDialog } from "@/components/common/confirm-dialog";
import { Button } from "@/components/ui/button";
import { promotePersonAction } from "../actions";

export function PromoteButton({ personId, personName, disabled }: { personId: string; personName: string; disabled: boolean }) {
  return (
    <ConfirmDialog
      title={`Promote ${personName} to technician?`}
      description={
        <p>
          They will be able to take services on their own. They are signed out now, and the new role applies when they sign in again. We
          tell them about it.
        </p>
      }
      confirmLabel="Promote to technician"
      success={`${personName} is now a technician.`}
      action={() => promotePersonAction(personId)}
      trigger={<Button disabled={disabled}>Promote to technician</Button>}
    />
  );
}
