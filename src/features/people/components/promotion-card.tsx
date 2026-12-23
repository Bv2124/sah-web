import { StatusBadge } from "@/components/common/status-badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { formatDuration } from "@/lib/format";
import type { PromotionStatus, UserItem } from "@/types/api";
import { PromoteButton } from "./promote-button";

/**
 * Where a trainee stands on becoming a technician: every training module that is switched on completed, and at least 3
 * services done as a co-technician (each long enough to count). The numbers and the "still to do" sentence come from the
 * API; the portal only lays them out. The
 * Promote button is offered when the API says the trainee is eligible, and the API checks again when it is pressed.
 */
export function PromotionCard({ person, status }: { person: UserItem; status: PromotionStatus }) {
  const trainingsDone = status.trainingsTotal > 0 && status.trainingsCompleted >= status.trainingsTotal;
  const coTechDone = status.coTechCompleted >= status.coTechNeeded;
  const modules = (status.modulesRemaining ?? []).map((module) => module.title);
  return (
    <Card>
      <CardHeader>
        <CardTitle>Becoming a technician</CardTitle>
        <CardDescription>A trainee can be promoted once both of these are done.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <ul className="space-y-3">
          <Condition
            done={trainingsDone}
            title="Every training module completed"
            detail={trainingDetail(status, modules)}
          />
          <Condition
            done={coTechDone}
            title={`At least ${status.coTechNeeded} services finished as a co-technician`}
            detail={coTechDetail(status)}
          />
        </ul>

        {status.eligible ? (
          <p className="font-medium">{person.name} is ready to be promoted.</p>
        ) : status.reasons.length > 0 ? (
          <div>
            <p className="font-medium">Still to do</p>
            <ul className="mt-1 list-disc space-y-1 pl-5 text-sm text-muted-foreground">
              {status.reasons.map((reason) => (
                <li key={reason}>{reason}</li>
              ))}
            </ul>
          </div>
        ) : null}

        {!person.isActive ? <p className="text-sm text-muted-foreground">This account is turned off. Turn it on before promoting.</p> : null}
        <PromoteButton personId={person.id} personName={person.name} disabled={!status.eligible || !person.isActive} />
      </CardContent>
    </Card>
  );
}

/** "1 of 4 done. Still to do: Food safety, Lifting" – or, with nothing switched on, a plain sentence saying so. */
export function trainingDetail(status: Pick<PromotionStatus, "trainingsTotal" | "trainingsCompleted">, remainingTitles: string[]): string {
  if (status.trainingsTotal === 0) return "There are no training modules switched on yet.";
  const done = `${status.trainingsCompleted} of ${status.trainingsTotal} done`;
  return remainingTitles.length > 0 ? `${done}. Still to do: ${remainingTitles.join(", ")}.` : done;
}

/** "0 of 3 done. 3 more to go – each visit must last at least 1 h." */
export function coTechDetail(status: Pick<PromotionStatus, "coTechCompleted" | "coTechNeeded" | "coTechRemaining" | "coTechMinMinutes">): string {
  const parts = [`${status.coTechCompleted} of ${status.coTechNeeded} done.`];
  if (status.coTechRemaining !== undefined && status.coTechRemaining > 0) parts.push(`${status.coTechRemaining} more to go.`);
  if (status.coTechMinMinutes !== undefined) parts.push(`Each visit must last at least ${formatDuration(status.coTechMinMinutes)}.`);
  return parts.join(" ");
}

function Condition({ done, title, detail }: { done: boolean; title: string; detail: string }) {
  return (
    <li className="flex flex-wrap items-start justify-between gap-2">
      <div>
        <p className="font-medium">{title}</p>
        <p className="text-sm text-muted-foreground">{detail}</p>
      </div>
      <StatusBadge label={done ? "Done" : "Not yet"} tone={done ? "done" : "waiting"} />
    </li>
  );
}
