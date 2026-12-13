"use client";

import { ConfirmDialog } from "@/components/common/confirm-dialog";
import { Button } from "@/components/ui/button";
import type { UserItem } from "@/types/api";
import { updatePersonAction } from "../actions";

/**
 * Turn an account off (and on again). Off means they are signed out straight away and can't sign in; nothing is deleted.
 * The API refuses it for someone who still leads an unfinished service and the dialog shows that message.
 */
export function AccountStatus({ person, allowed }: { person: UserItem; allowed: boolean }) {
  if (!allowed) {
    return <p className="text-sm text-muted-foreground">You can’t turn off your own account, or an account you don’t look after.</p>;
  }
  if (person.isActive) {
    return (
      <ConfirmDialog
        destructive
        title={`Turn off ${person.name}'s account?`}
        description={
          <p>
            They are signed out straight away and can’t sign in until you turn the account on again. Nothing is deleted. If they lead a
            service that isn’t finished yet, you’ll need to give it to someone else first.
          </p>
        }
        confirmLabel="Turn off account"
        success="Account turned off."
        action={() => updatePersonAction(person.id, { isActive: false })}
        trigger={<Button variant="destructive">Turn off account</Button>}
      />
    );
  }
  return (
    <ConfirmDialog
      title={`Turn on ${person.name}'s account?`}
      description={<p>They will be able to sign in again.</p>}
      confirmLabel="Turn on account"
      success="Account turned on."
      action={() => updatePersonAction(person.id, { isActive: true })}
      trigger={<Button>Turn on account</Button>}
    />
  );
}
