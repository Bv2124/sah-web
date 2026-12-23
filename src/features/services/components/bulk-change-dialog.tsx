"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Field, describedBy, fieldIds } from "@/components/common/field";
import { NativeSelect } from "@/components/common/native-select";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import type { ActionResult } from "@/lib/action";
import { cappedNote } from "@/lib/paging";
import { useAction } from "@/lib/use-action";
import type { BulkResult, Meta } from "@/types/api";
import { activeTechniciansAction, applyBulkAction, checkBulkAction } from "../actions";
import { bookingWindowHint } from "../booking";
import { PEOPLE_LIST_LIMIT } from "../people";
import { BULK_KINDS, appliedSummary, blockedItems, blockedLine, toBulkChange, type BulkFormValues, type BulkKind, type TimesMode } from "../bulk";

type Step =
  | { name: "form" }
  | { name: "review"; result: BulkResult }
  | { name: "done"; result: BulkResult };

/** Kinds with nothing to fill in: the dialog only explains the change before the check. */
const NO_FIELDS: readonly BulkKind[] = ["unassign", "hold", "release-hold"];

/** "times.serviceDate" (the API's name) → "serviceDate" (the form's). */
const formField = (name: string) => (name === "times.minutes" ? "shift" : name.replace(/^times\./, ""));

/**
 * Change several services at once. Fill in the change → the API checks every selected service and says which ones can't
 * take it and why → the person continues with the rest or stops → each service is changed on its own, with the same
 * rules as on its own page. Nothing is changed before the person confirms.
 */
export function BulkChangeDialog({
  kind,
  serviceIds,
  meta,
  onClose,
  onApplied,
}: {
  kind: BulkKind;
  serviceIds: readonly string[];
  meta: Pick<Meta, "cancelReasons" | "bookingWindow">;
  onClose: () => void;
  /** After the change was applied (the selection is cleared). */
  onApplied: () => void;
}) {
  const text = BULK_KINDS[kind];
  // The selection as it was when the dialog opened (the list clears its selection once the change is made).
  const [chosen] = useState(() => [...serviceIds]);
  const count = chosen.length;
  const [step, setStep] = useState<Step>({ name: "form" });
  const [values, setValues] = useState<BulkFormValues>({ timesMode: "date", shiftDirection: "later", overnight: false });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [problem, setProblem] = useState<string | null>(null);
  const [technicians, setTechnicians] = useState<{ id: string; name: string }[] | null>(null);
  /** The technician list is the first 100 A–Z; a search narrows it. */
  const [technicianSearch, setTechnicianSearch] = useState("");
  const [techniciansCapped, setTechniciansCapped] = useState(false);
  const { run, pending } = useAction();

  const set = (patch: Partial<BulkFormValues>) => setValues((current) => ({ ...current, ...patch }));
  const reason = meta.cancelReasons.find((option) => option.value === values.cancelReason);

  async function check(current: BulkFormValues = values) {
    setProblem(null);
    setErrors({});
    if (kind === "cancel" && reason?.noteRequired && !current.cancelNote?.trim()) {
      setErrors({ cancelNote: "Add a short note for this reason." });
      return;
    }
    const built = toBulkChange(kind, chosen, current);
    if (!built.ok) {
      setErrors(built.fields);
      return;
    }
    const result = await run(() => checkBulkAction(built.body), { refresh: false });
    if (result.ok) setStep({ name: "review", result: result.data });
    else showProblem(result);
  }

  async function apply() {
    const built = toBulkChange(kind, chosen, values);
    if (!built.ok) return;
    // Only the services the check said can change; the API checks each one again anyway.
    const ready = step.name === "review" ? step.result.items.filter((item) => item.ok).map((item) => item.id) : [];
    const result = await run(() => applyBulkAction({ ...built.body, serviceIds: ready }));
    if (!result.ok) {
      setProblem(result.error.message);
      return;
    }
    onApplied();
    if (result.data.failedCount === 0) {
      toast.success(appliedSummary(result.data));
      onClose();
    } else {
      setStep({ name: "done", result: result.data });
    }
  }

  function showProblem(result: Extract<ActionResult<unknown>, { ok: false }>) {
    const fields: Record<string, string> = {};
    for (const [name, message] of Object.entries(result.error.fields ?? {})) fields[formField(name)] = message;
    setErrors(fields);
    setProblem(Object.keys(fields).length > 0 ? null : result.error.message);
  }

  // Assigning: load the technicians when the dialog opens, and again (after a pause in typing) for what is searched.
  useEffect(() => {
    if (kind !== "assign") return;
    let active = true;
    const timer = setTimeout(
      () => {
        activeTechniciansAction(technicianSearch)
          .then((result) => {
            if (!active) return;
            if (result.ok) {
              setTechnicians(result.data.people);
              setTechniciansCapped(result.data.truncated);
            } else setProblem(result.error.message);
          })
          .catch(() => active && setProblem("We couldn't load the technicians. Please try again."));
      },
      technicianSearch === "" ? 0 : 300,
    );
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [kind, technicianSearch]);

  return (
    <Dialog open onOpenChange={(next) => !next && !pending && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{text.title(count)}</DialogTitle>
          <DialogDescription>{text.description}</DialogDescription>
        </DialogHeader>

        {problem ? (
          <Alert variant="destructive" role="alert">
            <AlertDescription>{problem}</AlertDescription>
          </Alert>
        ) : null}

        {step.name === "form" ? (
          <form
            noValidate
            className="space-y-4"
            onSubmit={(event) => {
              event.preventDefault();
              void check();
            }}
          >
            {kind === "change-times" ? <TimesFields values={values} set={set} errors={errors} bookingWindow={meta.bookingWindow} /> : null}

            {kind === "assign" ? (
              <Field name="userId" label="Technician" error={errors["userId"]} hint="Each service's own time is checked: someone busy at one of them is listed before anything changes.">
                <Input
                  type="search"
                  aria-label="Search technicians by name"
                  placeholder="Search by name"
                  autoComplete="off"
                  maxLength={80}
                  className="mb-2"
                  value={technicianSearch}
                  onChange={(event) => setTechnicianSearch(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") event.preventDefault();
                  }}
                />
                <NativeSelect
                  {...describedBy("userId", { hint: true, error: errors["userId"] })}
                  value={values.userId ?? ""}
                  disabled={technicians === null}
                  onChange={(event) => set({ userId: event.target.value })}
                >
                  <option value="">{technicians === null ? "Loading technicians…" : "Choose a technician"}</option>
                  {(technicians ?? []).map((person) => (
                    <option key={person.id} value={person.id}>
                      {person.name}
                    </option>
                  ))}
                </NativeSelect>
                {techniciansCapped ? (
                  <p role="status" className="mt-1.5 text-sm text-muted-foreground">
                    {cappedNote(PEOPLE_LIST_LIMIT, "technicians")}
                  </p>
                ) : technicians !== null && technicians.length === 0 ? (
                  <p role="status" className="mt-1.5 text-sm text-muted-foreground">
                    No active technician matches.
                  </p>
                ) : null}
              </Field>
            ) : null}

            {kind === "cancel" ? (
              <>
                <Field name="cancelReason" label="Reason" error={errors["cancelReason"]}>
                  <NativeSelect
                    {...describedBy("cancelReason", { error: errors["cancelReason"] })}
                    value={values.cancelReason ?? ""}
                    onChange={(event) => set({ cancelReason: event.target.value })}
                  >
                    <option value="">Choose a reason</option>
                    {meta.cancelReasons.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </NativeSelect>
                </Field>
                <p className="text-sm text-muted-foreground">Cancelling several services here never charges a cancellation fee. To charge one, cancel that service on its own page.</p>
                <Field name="cancelNote" label={reason?.noteRequired ? "Note" : "Note (optional)"} error={errors["cancelNote"]}>
                  <Textarea
                    rows={3}
                    maxLength={500}
                    {...describedBy("cancelNote", { error: errors["cancelNote"] })}
                    value={values.cancelNote ?? ""}
                    onChange={(event) => set({ cancelNote: event.target.value })}
                  />
                </Field>
              </>
            ) : null}

            {NO_FIELDS.includes(kind) ? (
              <p className="text-sm text-muted-foreground">Nothing changes until you have seen which services can take it.</p>
            ) : null}

            <DialogFooter>
              <Button type="button" variant="outline" disabled={pending} onClick={onClose}>
                Cancel
              </Button>
              <Button type="submit" disabled={pending || (kind === "assign" && technicians === null)}>
                {pending ? "Checking…" : "Check services"}
              </Button>
            </DialogFooter>
          </form>
        ) : null}

        {step.name === "review" ? (
          <ReviewStep
            result={step.result}
            confirmLabel={text.confirm(step.result.okCount)}
            destructive={text.destructive}
            pending={pending}
            onBack={onClose}
            onConfirm={() => void apply()}
          />
        ) : null}

        {step.name === "done" ? (
          <>
            <Alert role="status">
              <AlertTitle>{appliedSummary(step.result)}</AlertTitle>
              <AlertDescription>
                <BlockedList result={step.result} />
              </AlertDescription>
            </Alert>
            <DialogFooter>
              <Button type="button" onClick={onClose}>
                Close
              </Button>
            </DialogFooter>
          </>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}

/** The answer of the check: how many can change, which can't and why, then continue or stop. */
function ReviewStep({
  result,
  confirmLabel,
  destructive,
  pending,
  onBack,
  onConfirm,
}: {
  result: BulkResult;
  confirmLabel: string;
  destructive: boolean;
  pending: boolean;
  onBack: () => void;
  onConfirm: () => void;
}) {
  const total = result.items.length;
  const blocked = blockedItems(result);
  return (
    <>
      {blocked.length === 0 ? (
        <Alert role="status">
          <AlertTitle>All {total} selected can take this change.</AlertTitle>
          <AlertDescription>Nothing has changed yet.</AlertDescription>
        </Alert>
      ) : (
        <Alert variant="destructive" role="alert">
          <AlertTitle>
            {result.okCount === 0
              ? `None of the ${total} selected can take this change.`
              : `${blocked.length} of the ${total} selected can't take this change.`}
          </AlertTitle>
          <AlertDescription>
            <BlockedList result={result} />
            {result.okCount > 0 ? (
              <p className="mt-2">
                You can continue with the other {result.okCount} – the ones above stay as they are. Nothing has changed yet.
              </p>
            ) : null}
          </AlertDescription>
        </Alert>
      )}
      <DialogFooter>
        <Button type="button" variant="outline" disabled={pending} onClick={onBack}>
          {result.okCount === 0 ? "Close" : "Cancel"}
        </Button>
        {result.okCount > 0 ? (
          <Button type="button" variant={destructive ? "destructive" : "default"} disabled={pending} onClick={onConfirm}>
            {pending ? "Working…" : confirmLabel}
          </Button>
        ) : null}
      </DialogFooter>
    </>
  );
}

function BlockedList({ result }: { result: BulkResult }) {
  const blocked = blockedItems(result);
  if (blocked.length === 0) return null;
  return (
    <ul className="mt-2 max-h-56 list-disc space-y-1 overflow-y-auto pl-5">
      {blocked.map((item) => (
        <li key={item.id}>{blockedLine(item)}</li>
      ))}
    </ul>
  );
}

/** Move to a date (each keeps its hours) · shift by an amount · set one date and time for all. */
function TimesFields({
  values,
  set,
  errors,
  bookingWindow,
}: {
  values: BulkFormValues;
  set: (patch: Partial<BulkFormValues>) => void;
  errors: Record<string, string>;
  bookingWindow: Meta["bookingWindow"];
}) {
  const modes: { value: TimesMode; label: string; hint: string }[] = [
    { value: "date", label: "Move to another date", hint: "Each service keeps its own start and end time." },
    { value: "shift", label: "Shift by an amount", hint: "Every service moves earlier or later by the same amount (up to 7 days)." },
    { value: "set", label: "Same date and times for all", hint: bookingWindowHint(bookingWindow) },
  ];
  const mode = values.timesMode ?? "date";
  return (
    <>
      <fieldset className="space-y-2">
        <legend className="mb-1 text-sm font-medium">How to change the times</legend>
        {modes.map((option) => (
          <label key={option.value} className="flex cursor-pointer items-start gap-3 rounded-md border p-3 has-[:checked]:border-primary">
            <input
              type="radio"
              name="timesMode"
              value={option.value}
              checked={mode === option.value}
              onChange={() => set({ timesMode: option.value })}
              className="mt-1 size-4 accent-[var(--primary)]"
            />
            <span>
              <span className="block font-medium">{option.label}</span>
              <span className="block text-sm text-muted-foreground">{option.hint}</span>
            </span>
          </label>
        ))}
      </fieldset>

      {mode === "shift" ? (
        <div className="space-y-2">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {(
              [
                ["shiftDays", "Days"],
                ["shiftHours", "Hours"],
                ["shiftMinutes", "Minutes"],
              ] as const
            ).map(([name, label]) => (
              <Field key={name} name={name} label={label}>
                <Input
                  type="number"
                  inputMode="numeric"
                  min={0}
                  {...describedBy(name, { error: errors["shift"] })}
                  value={values[name] ?? ""}
                  onChange={(event) => set({ [name]: event.target.value })}
                />
              </Field>
            ))}
            <Field name="shiftDirection" label="Direction">
              <NativeSelect
                {...describedBy("shiftDirection", {})}
                value={values.shiftDirection ?? "later"}
                onChange={(event) => set({ shiftDirection: event.target.value as "later" | "earlier" })}
              >
                <option value="later">Later</option>
                <option value="earlier">Earlier</option>
              </NativeSelect>
            </Field>
          </div>
          {errors["shift"] ? (
            <p id={fieldIds("shift").error} role="alert" className="text-sm text-destructive">
              {errors["shift"]}
            </p>
          ) : null}
        </div>
      ) : (
        <div className={mode === "set" ? "grid gap-4 sm:grid-cols-3" : ""}>
          <Field name="serviceDate" label="Date" error={errors["serviceDate"]}>
            <Input
              type="date"
              {...describedBy("serviceDate", { error: errors["serviceDate"] })}
              value={values.serviceDate ?? ""}
              onChange={(event) => set({ serviceDate: event.target.value })}
            />
          </Field>
          {mode === "set" ? (
            <>
              <Field name="startTime" label="Start time" error={errors["startTime"]}>
                <Input
                  type="time"
                  step={300}
                  {...describedBy("startTime", { error: errors["startTime"] })}
                  value={values.startTime ?? ""}
                  onChange={(event) => set({ startTime: event.target.value })}
                />
              </Field>
              <Field name="endTime" label="End time" error={errors["endTime"]}>
                <Input
                  type="time"
                  step={300}
                  {...describedBy("endTime", { error: errors["endTime"] })}
                  value={values.endTime ?? ""}
                  onChange={(event) => set({ endTime: event.target.value })}
                />
              </Field>
            </>
          ) : null}
        </div>
      )}

      {mode === "set" ? (
        <div className="flex items-center gap-3">
          <Switch id={fieldIds("overnight").input} checked={Boolean(values.overnight)} onCheckedChange={(checked) => set({ overnight: checked })} />
          <Label htmlFor={fieldIds("overnight").input}>Overnight visit</Label>
        </div>
      ) : null}
    </>
  );
}
