"use client";

import { useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { Info } from "lucide-react";
import { Field, describedBy } from "@/components/common/field";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatDateTimeLong, formatRupees } from "@/lib/format";
import { splitFieldErrors } from "@/lib/form-errors";
import { useAction } from "@/lib/use-action";
import type { PricingSettings } from "@/types/api";
import { savePricingAction } from "../actions";
import {
  checkPricingForm,
  formFieldFor,
  multiplierTextToBp,
  multiplierWords,
  percentTextToBp,
  percentWords,
  pricingToForm,
  rupeesTextToPaise,
  type PricingFormValues,
} from "../pricing";

/** The one sentence that says what a change touches. */
export const PRICING_NOTE = "Changes apply to new bookings and re-pricing; existing bookings keep their price.";

/** Shown while nothing has been saved yet and the built-in numbers are in use. */
export function PlaceholderBanner() {
  return (
    <Alert role="status" className="border-primary/60 bg-accent text-accent-foreground">
      <Info aria-hidden />
      <AlertDescription className="text-accent-foreground">
        <p className="font-medium">These are placeholder prices – set your real prices.</p>
        <p>Nothing has been saved yet, so clients are being quoted the built-in numbers below.</p>
      </AlertDescription>
    </Alert>
  );
}

type Labelled = { type: string; label: string };

/** The prices for reading only (coordinators): the same numbers, in words, with no way to save. */
export function PricingSummary({ settings, kinds }: { settings: PricingSettings; kinds: Labelled[] }) {
  return (
    <div className="space-y-4">
      {settings.placeholder ? <PlaceholderBanner /> : null}
      <p className="text-sm text-muted-foreground">Only an administrator can change the prices.</p>
      <dl className="grid max-w-xl gap-x-6 gap-y-2 text-sm sm:grid-cols-[1fr_auto]">
        {kinds.map(({ type, label }) => (
          <div key={type} className="contents">
            <dt className="text-muted-foreground">{label}</dt>
            <dd className="font-medium">{formatRupees(settings.hourlyRatePaise[type] ?? 0)} an hour</dd>
          </div>
        ))}
        <dt className="text-muted-foreground">Overnight price</dt>
        <dd className="font-medium">{multiplierWords(settings.overnightMultiplierBp)} the hourly rate</dd>
        <dt className="text-muted-foreground">Technician’s share</dt>
        <dd className="font-medium">{percentWords(settings.techShareBp)} of the service amount</dd>
      </dl>
      {settings.updatedAt ? <p className="text-sm text-muted-foreground">Last changed {formatDateTimeLong(settings.updatedAt)}.</p> : null}
      <p className="text-sm text-muted-foreground">{PRICING_NOTE}</p>
    </div>
  );
}

/** "That is ₹250.10 an hour." next to what was typed; nothing while it can't be read yet. */
function rateWords(text: string | undefined): string | undefined {
  const parsed = rupeesTextToPaise(text ?? "");
  return parsed.ok ? `That is ${formatRupees(parsed.value)} an hour.` : undefined;
}

function multiplierWordsFor(text: string | undefined): string {
  const parsed = multiplierTextToBp(text ?? "");
  return parsed.ok ? `Overnight services cost ${multiplierWords(parsed.value)} the hourly rate.` : "How many times the hourly rate an overnight service costs.";
}

function shareWordsFor(text: string | undefined): string {
  const parsed = percentTextToBp(text ?? "");
  return parsed.ok ? `The technician gets ${percentWords(parsed.value)} of the service amount.` : "The part of the service amount that goes to the technician.";
}

/** The prices an administrator sets: one rate per kind of service, the overnight multiplier and the technician's share. */
export function PricingForm({ settings, kinds }: { settings: PricingSettings; kinds: Labelled[] }) {
  const [formMessage, setFormMessage] = useState<string | null>(null);
  const { run, pending } = useAction();
  const { defaults, limits } = settings;
  const fieldNames = [...kinds.map(({ type }) => `rate.${type}`), "overnight", "share"];
  const {
    register,
    handleSubmit,
    setError,
    reset,
    control,
    formState: { errors, isDirty },
  } = useForm<PricingFormValues>({ defaultValues: pricingToForm(settings) });
  const typed = useWatch({ control });

  async function onSubmit(values: PricingFormValues) {
    setFormMessage(null);
    const checked = checkPricingForm(values, limits);
    if (!checked.ok) {
      for (const [name, text] of Object.entries(checked.errors)) setError(name as "overnight", { message: text });
      return;
    }
    const result = await run(() => savePricingAction(checked.body), { success: "Prices saved. They apply to new bookings from now on." });
    if (result.ok) {
      reset(pricingToForm(result.data));
      return;
    }
    // The API names its fields `hourlyRatePaise.HOUSEHOLD`, `overnightMultiplierBp`, `techShareBp`.
    const mapped: ReturnType<typeof splitFieldErrors> = splitFieldErrors(
      { ...result.error, ...(result.error.fields ? { fields: Object.fromEntries(Object.entries(result.error.fields).map(([key, text]) => [formFieldFor(key) ?? key, text])) } : {}) },
      fieldNames,
    );
    for (const [name, text] of Object.entries(mapped.fields)) setError(name as "overnight", { message: text });
    setFormMessage(mapped.formMessage);
  }

  const rateError = (type: string) => errors.rate?.[type]?.message;
  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-6">
      {settings.placeholder ? <PlaceholderBanner /> : null}
      {formMessage ? (
        <Alert variant="destructive" role="alert">
          <AlertDescription>{formMessage}</AlertDescription>
        </Alert>
      ) : null}

      <fieldset className="space-y-3">
        <legend className="text-sm font-medium">Price for an hour of each kind of service</legend>
        <div className="grid gap-4 sm:grid-cols-2">
          {kinds.map(({ type, label }) => {
            const name = `rate.${type}` as const;
            return (
              <Field
                key={type}
                name={name}
                label={`${label} (₹ an hour)`}
                hint={`${rateWords(typed.rate?.[type]) ?? "Rupees for one hour."} Standard: ${formatRupees(defaults.hourlyRatePaise[type] ?? 0)}. Allowed: ${formatRupees(limits.ratePaise.min)} to ${formatRupees(limits.ratePaise.max)}.`}
                error={rateError(type)}
              >
                <Input inputMode="decimal" autoComplete="off" {...describedBy(name, { hint: true, error: rateError(type) })} {...register(name)} />
              </Field>
            );
          })}
        </div>
      </fieldset>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field
          name="overnight"
          label="Overnight multiplier (×)"
          hint={`${multiplierWordsFor(typed.overnight)} Standard: ${multiplierWords(defaults.overnightMultiplierBp)}. Allowed: ${multiplierWords(limits.overnightMultiplierBp.min)} to ${multiplierWords(limits.overnightMultiplierBp.max)}.`}
          error={errors.overnight?.message}
        >
          <Input inputMode="decimal" autoComplete="off" {...describedBy("overnight", { hint: true, error: errors.overnight?.message })} {...register("overnight")} />
        </Field>
        <Field
          name="share"
          label="Technician’s share (%)"
          hint={`${shareWordsFor(typed.share)} Standard: ${percentWords(defaults.techShareBp)}. Allowed: ${percentWords(limits.techShareBp.min)} to ${percentWords(limits.techShareBp.max)}.`}
          error={errors.share?.message}
        >
          <Input inputMode="decimal" autoComplete="off" {...describedBy("share", { hint: true, error: errors.share?.message })} {...register("share")} />
        </Field>
      </div>

      <p className="text-sm text-muted-foreground">{PRICING_NOTE}</p>
      {settings.updatedAt ? <p className="text-sm text-muted-foreground">Last changed {formatDateTimeLong(settings.updatedAt)}.</p> : null}

      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={pending || (!isDirty && !settings.placeholder)}>
          {pending ? "Saving…" : settings.placeholder ? "Save these prices" : "Save"}
        </Button>
        <Button type="button" variant="outline" disabled={pending} onClick={() => reset(pricingToForm(defaults), { keepDefaultValues: true })}>
          Reset to defaults
        </Button>
      </div>
    </form>
  );
}
