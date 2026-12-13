"use client";

import { ConfirmDialog } from "@/components/common/confirm-dialog";
import { Button } from "@/components/ui/button";
import { updatePersonAction } from "@/features/people/actions";

/**
 * Turn a coordinator's account off (and on again) from the Settings list, through the People page's own action
 * (PATCH /api/users/:id). Off means signed out straight away and no sign-in until it is turned on; nothing is deleted.
 */
export function CoordinatorAccountButton({ person }: { person: { id: string; name: string; isActive: boolean } }) {
  if (person.isActive) {
    return (
      <ConfirmDialog
        destructive
        title={`Turn off ${person.name}'s account?`}
        description={<p>They are signed out straight away and can’t sign in until you turn the account on again. Nothing is deleted.</p>}
        confirmLabel="Turn off account"
        success="Account turned off."
        action={() => updatePersonAction(person.id, { isActive: false })}
        trigger={
          <Button type="button" variant="ghost" size="sm" aria-label={`Turn off ${person.name}'s account`}>
            Turn off
          </Button>
        }
      />
    );
  }
  return (
    <ConfirmDialog
      title={`Turn on ${person.name}'s account?`}
      description={<p>They will be able to sign in to the portal again.</p>}
      confirmLabel="Turn on account"
      success="Account turned on."
      action={() => updatePersonAction(person.id, { isActive: true })}
      trigger={
        <Button type="button" variant="ghost" size="sm" aria-label={`Turn on ${person.name}'s account`}>
          Turn on
        </Button>
      }
    />
  );
}
