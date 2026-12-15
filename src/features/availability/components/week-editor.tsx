"use client";

import { useState } from "react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAction } from "@/lib/use-action";
import type { Availability } from "@/types/api";
import { saveWeeklyAction } from "../actions";
import { WEEKDAY_NAMES, endFromInput, endToInput, rowsFrom, toWeeklyBody, weekSummary, type WeekRow } from "../week";

/**
 * A person's usual week: which days they work and the hours. Staff can only give them services inside it. The parent
 * gives this a new `key` when the saved week changes, so it never shows what was there before.
 */
export function WeekEditor({ personId, personName, availability }: { personId: string; personName: string; availability: Availability }) {
  const [rows, setRows] = useState<WeekRow[]>(() => rowsFrom(availability));
  const [problem, setProblem] = useState<string | null>(null);
  const { run, pending } = useAction();

  const change = (weekday: number, patch: Partial<WeekRow>) =>
    setRows((current) => current.map((row) => (row.weekday === weekday ? { ...row, ...patch } : row)));

  async function save() {
    setProblem(null);
    const result = await run(() => saveWeeklyAction(personId, toWeeklyBody(rows)), { success: `Saved ${personName}'s working hours.` });
    if (!result.ok) setProblem(result.error.fields?.["days"] ?? result.error.message);
  }

  async function clear() {
    setProblem(null);
    const result = await run(() => saveWeeklyAction(personId, { days: [] }), { success: `${personName} can be given a service at any time again.` });
    if (!result.ok) setProblem(result.error.message);
  }

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">{weekSummary(availability)}</p>
      <ul className="divide-y rounded-md border">
        {rows.map((row) => {
          const name = WEEKDAY_NAMES[row.weekday];
          return (
            <li key={row.weekday} className="grid items-center gap-3 px-4 py-3 sm:grid-cols-[10rem_1fr]">
              <div className="flex items-center gap-2">
                <Checkbox
                  id={`working-${row.weekday}`}
                  checked={row.working}
                  onCheckedChange={(checked) => change(row.weekday, { working: checked === true })}
                />
                <Label htmlFor={`working-${row.weekday}`}>
                  {name}
                  <span className="sr-only">{row.working ? " – works" : " – day off"}</span>
                </Label>
              </div>
              {row.working ? (
                <div className="flex flex-wrap items-center gap-2">
                  <Label htmlFor={`from-${row.weekday}`} className="sr-only">
                    {name} from
                  </Label>
                  <Input
                    id={`from-${row.weekday}`}
                    type="time"
                    className="w-32"
                    value={row.startTime}
                    onChange={(event) => change(row.weekday, { startTime: event.target.value })}
                  />
                  <span aria-hidden>to</span>
                  <Label htmlFor={`until-${row.weekday}`} className="sr-only">
                    {name} until
                  </Label>
                  <Input
                    id={`until-${row.weekday}`}
                    type="time"
                    className="w-32"
                    value={endToInput(row.endTime)}
                    onChange={(event) => change(row.weekday, { endTime: endFromInput(event.target.value) })}
                  />
                  {row.endTime === "24:00" ? <span className="text-sm text-muted-foreground">(until midnight)</span> : null}
                </div>
              ) : (
                <span className="text-sm text-muted-foreground">Day off</span>
              )}
            </li>
          );
        })}
      </ul>
      {problem ? (
        <Alert variant="destructive" role="alert">
          <AlertDescription>{problem}</AlertDescription>
        </Alert>
      ) : null}
      <div className="flex flex-wrap gap-2">
        <Button type="button" onClick={save} disabled={pending}>
          {pending ? "Saving…" : "Save working hours"}
        </Button>
        {availability.weeklySet ? (
          <Button type="button" variant="outline" onClick={clear} disabled={pending}>
            Remove the limits (free any time)
          </Button>
        ) : null}
      </div>
    </div>
  );
}
