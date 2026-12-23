"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { Search } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { SahLoader } from "@/components/common/sah-loader";
import type { ActionResult } from "@/lib/action";
import { labelOf } from "@/lib/labels";
import { cappedNote } from "@/lib/paging";
import { useAction } from "@/lib/use-action";
import { cn } from "@/lib/utils";
import type { Meta } from "@/types/api";
import { availablePeopleAction } from "../actions";
import { availableRoleFor, pickerRows, type PickPurpose, type PickerRow } from "../assignment";

type Slot = { startAt: string; endAt: string; regionId?: string | undefined };

type Load = { state: "idle" | "loading" } | { state: "failed"; message: string } | { state: "ready"; rows: PickerRow[]; capped: boolean };

/** Waits for a pause in typing before asking the API. */
const SEARCH_DEBOUNCE_MS = 300;

/**
 * Choose a person for a service's time: who is free is asked of the API when the dialog opens, busy people are shown
 * with the reason ("This person already has SAH-000012 on …"), and the choice is checked again by the API when saved.
 * Used to assign or change the lead, to add a co-technician, and to approve a co-technician request.
 * A long list is cut by the API: the dialog then says so and a search box narrows it by name.
 */
export function PeoplePickerDialog({
  trigger,
  title,
  description,
  slot,
  resolveSlot,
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
  slot: Slot;
  /** Adjusts the time each time the list is loaded (a handover needs "from now", which can't be worked out while rendering). */
  resolveSlot?: (slot: Slot) => Slot;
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
  const [search, setSearch] = useState("");
  const latest = useRef(0);
  const searchTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const { run, pending } = useAction();
  const groupName = useId();

  useEffect(() => () => clearTimeout(searchTimer.current), []);

  async function fetchPeople(text: string = search) {
    const ask = ++latest.current;
    setLoad({ state: "loading" });
    let result: Awaited<ReturnType<typeof availablePeopleAction>>;
    try {
      result = await availablePeopleAction({ ...(resolveSlot ? resolveSlot(slot) : slot), role: availableRoleFor(purpose, isSample), ...(text.trim() ? { q: text.trim() } : {}) });
    } catch {
      result = { ok: false, error: { code: "REQUEST_FAILED", message: "We couldn't load the list. Please try again." } };
    }
    if (ask !== latest.current) return; // a newer request has started
    setLoad(
      result.ok
        ? {
            state: "ready",
            rows: pickerRows(result.data.people, { purpose, isSample, onService: new Set(onService) }),
            capped: result.data.truncated,
          }
        : { state: "failed", message: result.error.message },
    );
  }

  const rows = load.state === "ready" ? load.rows : [];
  const capped = load.state === "ready" && load.capped;

  function onSearch(text: string) {
    setSearch(text);
    clearTimeout(searchTimer.current);
    searchTimer.current = setTimeout(() => void fetchPeople(text), SEARCH_DEBOUNCE_MS);
  }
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
        setSearch("");
        clearTimeout(searchTimer.current);
        if (next) void fetchPeople("");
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

        <div className="relative">
          <Search aria-hidden className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="search"
            aria-label="Search by name"
            placeholder="Search by name"
            autoComplete="off"
            maxLength={80}
            className="pl-9"
            value={search}
            onChange={(event) => onSearch(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") event.preventDefault();
            }}
          />
        </div>

        {load.state === "loading" || load.state === "idle" ? (
          <SahLoader size={72} label="Checking who is free…" className="py-4" />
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
            {search.trim()
              ? "No one matches that name."
              : purpose === "primary" && isSample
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
        {capped ? (
          <p role="status" className="text-sm text-muted-foreground">
            {cappedNote(rows.length, "people")}
          </p>
        ) : null}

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
