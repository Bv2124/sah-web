"use client";

import { Check, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PeoplePickerDialog } from "@/features/services/components/people-picker-dialog";
import type { Meta, RequestType } from "@/types/api";
import { approveRequestAction, declineRequestAction } from "../actions";
import { DecisionDialog } from "./decision-dialog";

/**
 * Approve / Decline for one waiting request. Staff answer cancel and co-technician requests; a pause request is the
 * client's to answer in their app, so it gets no buttons. Approving a co-technician request asks who to add.
 */
export function RequestDecision({
  request,
  service,
  onService,
  meta,
}: {
  request: { id: string; type: RequestType };
  service: { code: string; startAt: string; endAt: string; regionId?: string | undefined; isSample?: boolean | undefined };
  /** People already on the service, as far as the page knows (the API checks again). */
  onService: readonly string[];
  meta: Pick<Meta, "regions" | "roles">;
}) {
  if (request.type === "HOLD") {
    return <p className="text-sm text-muted-foreground">The client answers this in their app.</p>;
  }

  const decline = (
    <DecisionDialog
      trigger={
        <Button size="sm" variant="outline">
          <X aria-hidden />
          Decline
        </Button>
      }
      title={request.type === "CANCEL" ? `Keep ${service.code} going?` : `Decline the request for help on ${service.code}?`}
      description="The technician who asked is told, with your note if you add one."
      confirmLabel="Decline the request"
      success="Request declined. The technician has been told."
      action={(note) => declineRequestAction(request.id, { note })}
    />
  );

  if (request.type === "CANCEL") {
    return (
      <div className="flex flex-wrap gap-2">
        <DecisionDialog
          trigger={
            <Button size="sm" variant="destructive">
              <Check aria-hidden />
              Approve
            </Button>
          }
          title={`Cancel ${service.code}?`}
          description="Approving cancels the service with the technician’s reason. The client and everyone on the service are told; a paid payment becomes “Refund pending”."
          confirmLabel="Cancel the service"
          destructive
          success={`${service.code} is cancelled. The client has been told.`}
          action={(note) => approveRequestAction(request.id, { note })}
        />
        {decline}
      </div>
    );
  }

  return (
    <div className="flex flex-wrap gap-2">
      <PeoplePickerDialog
        trigger={
          <Button size="sm">
            <Check aria-hidden />
            Approve
          </Button>
        }
        title={`Add a co-technician to ${service.code}`}
        description="Choose who will help. They must be free for the whole visit."
        slot={{ startAt: service.startAt, endAt: service.endAt, regionId: service.regionId }}
        purpose="co-tech"
        isSample={service.isSample ?? false}
        onService={onService}
        meta={meta}
        confirmLabel={(name) => `Add ${name} and approve`}
        success={(name) => `${name} is now helping on ${service.code}.`}
        action={(userId) => approveRequestAction(request.id, { userId })}
      />
      {decline}
    </div>
  );
}
