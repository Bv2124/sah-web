"use client";

import { useId, useRef, useState, type ReactNode } from "react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import type { ActionResult } from "@/lib/action";
import { labelOf } from "@/lib/labels";
import { useAction } from "@/lib/use-action";
import { cn } from "@/lib/utils";
import type { Meta } from "@/types/api";
import { availablePeopleAction } from "../actions";
import { availableRoleFor, pickerRows, type PickPurpose, type PickerRow } from "../assignment";

type Load = { state: "idle" | "loading" } | { state: "failed"; message: string } | { state: "ready"; rows: PickerRow[] };

/**
 * Choose a person for a service's time: who is free is asked of the API when the dialog opens, busy people are shown
 * with the reason ("This person already has SAH-000012 on …"), and the choice is checked again by the API when saved.
 * Used to assign or change the lead, to add a co-technician, and to approve a co-technician request.
 */
export function PeoplePickerDialog({
  trigger,
  title,
  description,
  slot,
  purpose,
  isSample,
  onService,
  meta,
  confirmLabel,
  success,
  action,
}: {
  trigger: ReactNode;
  title: string;
  description: ReactNode;
  /** The service's time (ISO instants) and region – people from that region are listed first. */
  slot: { startAt: string; endAt: string; regionId?: string | undefined };
  purpose: PickPurpose;
  isSample: boolean;
  /** People already on the service (they can't be chosen again). */
  onService: readonly string[];
  /** For the role and region names. */
  meta: Pick<Meta, "regions" | "roles">;
  confirmLabel: (name: string) => string;
  success: (name: string) => string;
  action: (userId: string) => Promise<ActionResult<unknown>>;
}) {
  const [open, setOpen] = useState(false);
  const [load, setLoad] = useState<Load>({ state: "idle" });
  const [chosen, setChosen] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const latest = useRef(0);
  const { run, pending } = useAction();
  const groupName = useId();

  async function fetchPeople() {
    const ask = ++latest.current;
    setLoad({ state: "loading" });
    let result: Awaited<ReturnType<typeof availablePeopleAction>>;
    try {
      result = await availablePeopleAction({ ...slot, role: availableRoleFor(purpose, isSample) });
    } catch {
      result = { ok: false, error: { code: "REQUEST_FAILED", message: "We couldn't load the list. Please try again." } };
    }
    if (ask !== latest.current) return; // a newer request has started
    setLoad(
      result.ok
        ? { state: "ready", rows: pickerRows(result.data, { purpose, isSample, onService: new Set(onService) }) }
        : { state: "failed", message: result.error.message },
    );
  }

  const rows = load.state === "ready" ? load.rows : [];
  const person = rows.find((row) => row.id === chosen && row.blockedBecause === null) ?? null;

  async function confirm() {
    if (!person) return;
    setProblem(null);
    const result = await run(() => action(person.id), { success: success(person.name) });
    if (result.ok) {
      setOpen(false);
      return;
    }
    setProblem(result.error.message);
    void fetchPeople(); // someone may have been booked meanwhile – show the list as it is now
  }

  const regionName = (id: string | null) => meta.regions.find((region) => region.id === id)?.name ?? null;

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (pending) return;
        setOpen(next);
        setChosen(null);
        setProblem(null);
        if (next) void fetchPeople();
      }}
    >
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription asChild>
            <div>{description}</div>
          </DialogDescription>
        </DialogHeader>

        {problem ? (
          <Alert variant="destructive" role="alert">
            <AlertDescription>{problem}</AlertDescription>
          </Alert>
        ) : null}

        {load.state === "loading" || load.state === "idle" ? (
          <div className="space-y-2" aria-label="Loading who is free">
            {[0, 1, 2].map((key) => (
              <Skeleton key={key} className="h-14 w-full" />
            ))}
          </div>
        ) : load.state === "failed" ? (
          <Alert variant="destructive" role="alert">
            <AlertDescription className="flex flex-wrap items-center justify-between gap-3">
              <span>{load.message}</span>
              <Button type="button" size="sm" variant="outline" onClick={() => void fetchPeople()}>
                Try again
              </Button>
            </AlertDescription>
          </Alert>
        ) : rows.length === 0 ? (
          <p className="rounded-lg border border-dashed p-4 text-sm text-muted-foreground">
            {purpose === "primary" && isSample
              ? "There are no active trainees yet. A sample service is led by a trainee."
              : "There is no one to choose yet."}
          </p>
        ) : (
          <fieldset className="max-h-[50vh] space-y-2 overflow-y-auto pr-1">
            <legend className="sr-only">{title}</legend>
            {rows.map((row) => {
              const blocked = row.blockedBecause !== null;
              const region = regionName(row.regionId);
              return (
                <label
                  key={row.id}
                  className={cn(
                    "flex items-start gap-3 rounded-lg border p-3",
                    blocked ? "cursor-not-allowed bg-muted/50" : "cursor-pointer hover:bg-accent/40",
                    chosen === row.id && !blocked && "border-primary ring-2 ring-primary/30",
                  )}
                >
                  <input
                    type="radio"
                    name={groupName}
                    value={row.id}
                    disabled={blocked || pending}
                    checked={chosen === row.id}
                    onChange={() => setChosen(row.id)}
                    className="mt-1 size-4 accent-[var(--primary)]"
                  />
                  <span className="min-w-0 flex-1 space-y-1">
                    <span className="flex flex-wrap items-center gap-2">
                      <span className={cn("font-medium", blocked && "text-muted-foreground")}>{row.name}</span>
                      <Badge variant="outline">{labelOf(meta.roles, row.role)}</Badge>
                      {region ? <span className="text-sm text-muted-foreground">{region}</span> : null}
                      {slot.regionId && row.regionId === slot.regionId ? <Badge variant="secondary">Same region</Badge> : null}
                    </span>
                    <span className={cn("block text-sm", blocked ? "text-foreground" : "text-muted-foreground")}>
                      {blocked ? row.blockedBecause : "Free at this time."}
                    </span>
                  </span>
                </label>
              );
            })}
          </fieldset>
        )}

        <DialogFooter>
          <Button type="button" variant="outline" disabled={pending} onClick={() => setOpen(false)}>
            Cancel
          </Button>
          <Button type="button" disabled={!person || pending} onClick={() => void confirm()}>
            {pending ? "Saving…" : person ? confirmLabel(person.name) : "Choose someone"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
