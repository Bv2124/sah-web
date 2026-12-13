"use client";

import { ConfirmDialog } from "@/components/common/confirm-dialog";
import { Button } from "@/components/ui/button";
import { switchRegionAction } from "../actions";
import { SWITCH_OFF_MEANS, SWITCH_ON_MEANS } from "../words";

/**
 * Switch a region off (it disappears from booking) or back on, after saying what that means. The API refuses to switch
 * off the last region that is on; the dialog stays open and shows why.
 */
export function RegionSwitchButton({ region }: { region: { id: string; name: string; isActive: boolean } }) {
  if (region.isActive) {
    return (
      <ConfirmDialog
        destructive
        title={`Switch off ${region.name}?`}
        description={<p>{SWITCH_OFF_MEANS}</p>}
        confirmLabel="Switch off"
        success={`${region.name} switched off.`}
        action={() => switchRegionAction(region.id, false)}
        trigger={
          <Button type="button" variant="ghost" size="sm" aria-label={`Switch off ${region.name}`}>
            Switch off
          </Button>
        }
      />
    );
  }
  return (
    <ConfirmDialog
      title={`Switch on ${region.name}?`}
      description={<p>{SWITCH_ON_MEANS}</p>}
      confirmLabel="Switch on"
      success={`${region.name} switched on.`}
      action={() => switchRegionAction(region.id, true)}
      trigger={
        <Button type="button" variant="ghost" size="sm" aria-label={`Switch on ${region.name}`}>
          Switch on
        </Button>
      }
    />
  );
}
