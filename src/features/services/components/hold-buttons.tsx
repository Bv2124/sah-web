"use client";

import { Pause, Play } from "lucide-react";
import { ConfirmDialog } from "@/components/common/confirm-dialog";
import { Button } from "@/components/ui/button";
import { holdServiceAction, releaseHoldAction } from "../actions";

/** "Put on hold" / "Take off hold" for one service – shown only when `allowedActions` from the API offers them. */
export function HoldButtons({ serviceId, code, allowedActions }: { serviceId: string; code: string; allowedActions: readonly string[] }) {
  return (
    <>
      {allowedActions.includes("hold") ? (
        <ConfirmDialog
          trigger={
            <Button variant="outline">
              <Pause aria-hidden />
              Put on hold
            </Button>
          }
          title={`Put ${code} on hold?`}
          description="The client and everyone on the service are told. The technician can't carry on until staff take the hold off."
          confirmLabel="Put on hold"
          success={`${code} is on hold. Everyone on the service has been told.`}
          action={() => holdServiceAction(serviceId)}
        />
      ) : null}
      {allowedActions.includes("release-hold") ? (
        <ConfirmDialog
          trigger={
            <Button variant="outline">
              <Play aria-hidden />
              Take off hold
            </Button>
          }
          title={`Take ${code} off hold?`}
          description="It goes back to the status it had before the hold, and everyone on the service is told."
          confirmLabel="Take off hold"
          success={`${code} is back on. Everyone on the service has been told.`}
          action={() => releaseHoldAction(serviceId)}
        />
      ) : null}
    </>
  );
}
