import { CheckCircle2, Circle, CircleSlash, PauseCircle } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatDateTimeLong } from "@/lib/format";
import type { Meta } from "@/types/api";
import { timelineSteps } from "../timeline";

const ICONS = { done: CheckCircle2, now: PauseCircle, stopped: CircleSlash, later: Circle } as const;

export function StatusTimeline({ service, cancelReasons }: { service: Parameters<typeof timelineSteps>[0]; cancelReasons: Meta["cancelReasons"] }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Progress</CardTitle>
      </CardHeader>
      <CardContent>
        <ol className="space-y-4">
          {timelineSteps(service, cancelReasons).map((step) => {
            const Icon = ICONS[step.state];
            return (
              <li key={step.label} className="flex gap-3">
                <Icon aria-hidden className={step.state === "later" ? "mt-0.5 size-5 shrink-0 text-muted-foreground" : step.state === "stopped" ? "mt-0.5 size-5 shrink-0 text-destructive" : "mt-0.5 size-5 shrink-0 text-primary"} />
                <div>
                  <p className={step.state === "later" ? "text-muted-foreground" : "font-medium"}>{step.label}</p>
                  <p className="text-sm text-muted-foreground">
                    {step.at ? formatDateTimeLong(step.at) : step.state === "later" ? "Not yet" : step.state === "now" ? "Now" : ""}
                  </p>
                  {step.detail ? <p className="text-sm">{step.detail}</p> : null}
                </div>
              </li>
            );
          })}
        </ol>
      </CardContent>
    </Card>
  );
}
