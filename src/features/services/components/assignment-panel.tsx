"use client";

import { UserMinus, UserPlus, Users } from "lucide-react";
import { ConfirmDialog } from "@/components/common/confirm-dialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { formatDateTimeLong } from "@/lib/format";
import type { Meta, ServiceDetail } from "@/types/api";
import { addCoTechAction, assignAction, removeCoTechAction, unassignAction } from "../actions";
import { PeoplePickerDialog } from "./people-picker-dialog";

type AssignmentService = Pick<ServiceDetail, "id" | "code" | "isSample" | "startAt" | "endAt" | "region" | "primary" | "coTechs" | "allowedActions">;

/**
 * Who does the service: the person leading it (assign, change or take off) and the co-technicians (add or remove).
 * Buttons follow `allowedActions`; the picker shows who is free for this time, and why the others aren't.
 */
export function AssignmentPanel({ service, meta }: { service: AssignmentService; meta: Pick<Meta, "regions" | "roles"> }) {
  const canAssign = service.allowedActions.includes("assign");
  const canUnassign = service.allowedActions.includes("unassign");
  // Adding and removing co-technicians are allowed at the same times (any status but completed or cancelled).
  const canChangeCoTechs = service.allowedActions.includes("add-co-tech");
  const onService = [service.primary?.id, ...service.coTechs.map((person) => person.id)].filter((id): id is string => Boolean(id));
  const slot = { startAt: service.startAt, endAt: service.endAt, regionId: service.region.id };
  const lead = service.isSample ? "trainee" : "technician";

  return (
    <Card>
      <CardHeader>
        <CardTitle>Who’s doing it</CardTitle>
        <CardDescription>
          {service.isSample ? "A sample service is led by a trainee." : "A technician leads the service; co-technicians help and can only read it."}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <section aria-labelledby="lead-heading" className="space-y-3">
          <h3 id="lead-heading" className="text-sm font-medium text-muted-foreground">
            Leads the service
          </h3>
          {service.primary ? (
            <div>
              <p className="font-medium">{service.primary.name}</p>
              <p className="text-sm text-muted-foreground">
                {service.primary.phone} · assigned {formatDateTimeLong(service.primary.assignedAt)}
              </p>
            </div>
          ) : (
            <p className="text-muted-foreground">No one yet – this service needs a {lead}.</p>
          )}
          <div className="flex flex-wrap gap-2">
            {canAssign ? (
              <PeoplePickerDialog
                trigger={
                  <Button variant={service.primary ? "outline" : "default"} size="sm">
                    <UserPlus aria-hidden />
                    {service.primary ? `Change the ${lead}` : `Assign a ${lead}`}
                  </Button>
                }
                title={service.primary ? `Change the ${lead}` : `Assign a ${lead}`}
                description={`Everyone who could lead ${service.code} at this time. People from the service’s region come first.`}
                slot={slot}
                purpose="primary"
                isSample={service.isSample}
                onService={onService}
                meta={meta}
                confirmLabel={(name) => `Assign ${name}`}
                success={(name) => `${name} now leads ${service.code}. They have been told.`}
                action={(userId) => assignAction(service.id, userId)}
              />
            ) : null}
            {canUnassign && service.primary ? (
              <ConfirmDialog
                trigger={
                  <Button variant="outline" size="sm">
                    <UserMinus aria-hidden />
                    Take {service.primary.name} off
                  </Button>
                }
                title={`Take ${service.primary.name} off ${service.code}?`}
                description="The service goes back to needing someone. They and the client are told, and requests they raised that are still waiting are declined."
                confirmLabel="Take them off"
                destructive
                success={`${service.primary.name} is no longer on ${service.code}.`}
                action={() => unassignAction(service.id)}
              />
            ) : null}
          </div>
        </section>

        <section aria-labelledby="co-tech-heading" className="space-y-3">
          <h3 id="co-tech-heading" className="text-sm font-medium text-muted-foreground">
            Co-technicians
          </h3>
          {service.coTechs.length === 0 ? (
            <p className="text-muted-foreground">None.</p>
          ) : (
            <ul className="divide-y rounded-lg border">
              {service.coTechs.map((person) => (
                <li key={person.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
                  <div>
                    <p className="font-medium">{person.name}</p>
                    <p className="text-sm text-muted-foreground">{person.phone}</p>
                  </div>
                  {canChangeCoTechs ? (
                    <ConfirmDialog
                      trigger={
                        <Button variant="ghost" size="sm" aria-label={`Remove ${person.name}`}>
                          Remove
                        </Button>
                      }
                      title={`Remove ${person.name} from ${service.code}?`}
                      description="They stop seeing this service in their app."
                      confirmLabel="Remove"
                      destructive
                      success={`${person.name} is no longer on ${service.code}.`}
                      action={() => removeCoTechAction(service.id, person.id)}
                    />
                  ) : null}
                </li>
              ))}
            </ul>
          )}
          {canChangeCoTechs ? (
            <PeoplePickerDialog
              trigger={
                <Button variant="outline" size="sm">
                  <Users aria-hidden />
                  Add a co-technician
                </Button>
              }
              title="Add a co-technician"
              description={`A technician or trainee who helps on ${service.code}. Trainees need co-technician services before they can be promoted.`}
              slot={slot}
              purpose="co-tech"
              isSample={service.isSample}
              onService={onService}
              meta={meta}
              confirmLabel={(name) => `Add ${name}`}
              success={(name) => `${name} is now a co-technician on ${service.code}.`}
              action={(userId) => addCoTechAction(service.id, userId)}
            />
          ) : null}
        </section>
      </CardContent>
    </Card>
  );
}
