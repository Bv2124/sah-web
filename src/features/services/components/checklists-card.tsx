import { CheckCircle2, XCircle } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { formatDateTimeLong } from "@/lib/format";
import type { Meta, ServiceDetail } from "@/types/api";

const PHASES = [
  { phase: "PRE", title: "Before the work", empty: "The technician saves this check when they arrive." },
  { phase: "POST", title: "After the work", empty: "The technician saves this check when the work is done." },
] as const;

/** The pre-work and post-work checks, item by item, as the technician saved them. Read-only: they are saved from the app. */
export function ChecklistsCard({ checklists, template }: { checklists: ServiceDetail["checklists"]; template: Meta["checklistTemplate"] }) {
  const labelFor = (key: string) => template.find((item) => item.key === key)?.label ?? key;
  return (
    <Card>
      <CardHeader>
        <CardTitle>Checks</CardTitle>
        <CardDescription>Both checks are needed before the service can be completed.</CardDescription>
      </CardHeader>
      <CardContent className="grid gap-6 md:grid-cols-2">
        {PHASES.map(({ phase, title, empty }) => {
          const saved = checklists.find((checklist) => checklist.phase === phase);
          return (
            <section key={phase} aria-labelledby={`check-${phase}`} className="space-y-3">
              <h3 id={`check-${phase}`} className="font-medium">
                {title}
              </h3>
              {saved ? (
                <>
                  <p className="text-sm text-muted-foreground">
                    Saved by {saved.recordedByName} · {formatDateTimeLong(saved.recordedAt)}
                  </p>
                  <ul className="space-y-2">
                    {saved.items.map((item) => (
                      <li key={item.key} className="flex gap-2">
                        {item.checked ? (
                          <CheckCircle2 aria-hidden className="mt-0.5 size-4 shrink-0 text-primary" />
                        ) : (
                          <XCircle aria-hidden className="mt-0.5 size-4 shrink-0 text-destructive" />
                        )}
                        <div className="text-sm">
                          <p>
                            {labelFor(item.key)} <span className="text-muted-foreground">– {item.checked ? "done" : "not done"}</span>
                          </p>
                          {item.note ? <p className="text-muted-foreground">Note: {item.note}</p> : null}
                        </div>
                      </li>
                    ))}
                  </ul>
                  {saved.homeConditionNote ? (
                    <p className="rounded-md bg-muted p-2 text-sm">
                      <span className="font-medium">Home on arrival: </span>
                      {saved.homeConditionNote}
                    </p>
                  ) : null}
                </>
              ) : (
                <p className="text-sm text-muted-foreground">Not saved yet. {empty}</p>
              )}
            </section>
          );
        })}
      </CardContent>
    </Card>
  );
}
