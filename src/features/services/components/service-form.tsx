"use client";

import { useLayoutEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { zodResolver } from "@hookform/resolvers/zod";
import { Calculator } from "lucide-react";
import { Controller, useForm, useWatch, type Control } from "react-hook-form";
import { toast } from "sonner";
import { Field, describedBy, fieldIds } from "@/components/common/field";
import { NativeSelect } from "@/components/common/native-select";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { formatDuration, formatRange, formatRupees, todayInIndia } from "@/lib/format";
import { splitFieldErrors } from "@/lib/form-errors";
import { useAction } from "@/lib/use-action";
import type { Meta, QuoteResult } from "@/types/api";
import { createServiceAction, quoteServiceAction } from "../actions";
import { bookingWindowHint, pointFrom, quoteKey } from "../booking";
import { useBookingGuard } from "../use-booking-guard";
import { serviceFormSchema, type ServiceFormInput, type ServiceFormValues } from "../schemas";
import { ClientPicker, type ClientOption } from "./client-picker";
import { DEFAULT_MAP_CENTER, PinMap } from "./map";

const FIELDS = [
  "clientId",
  "type",
  "regionId",
  "address",
  "lat",
  "lng",
  "priority",
  "careNotes",
  "paymentMode",
  "serviceDate",
  "startTime",
  "endTime",
  "overnight",
  "isSample",
  "extensionApproved",
] as const;
type FieldName = (typeof FIELDS)[number];

const QUOTE_FIELDS = ["type", "serviceDate", "startTime", "endTime"] as const;

type BookingMeta = Pick<Meta, "serviceTypes" | "priorities" | "paymentModes" | "regions" | "bookingWindow">;

/**
 * "New service": the ten booking inputs, the client, and the staff-only switches. "Check price" asks the API for the
 * price and the booking rules without saving; booking runs the same rules again and opens the new service's page.
 */
export function ServiceForm({ meta, initialClient }: { meta: BookingMeta; initialClient: ClientOption | null }) {
  const router = useRouter();
  const { run, pending } = useAction();
  /** One key per form, kept for every retry until the booking succeeds, and a lock once it has (idempotency.ts). */
  const { keyForBooking, isLocked, markBooked, booked, startAgain } = useBookingGuard();
  const [client, setClient] = useState<ClientOption | null>(initialClient);
  const [formMessage, setFormMessage] = useState<string | null>(null);
  const [quote, setQuote] = useState<{ key: string; result: QuoteResult } | null>(null);
  const [quoting, setQuoting] = useState(false);

  const {
    register,
    control,
    handleSubmit,
    setError,
    setValue,
    getValues,
    trigger,
    clearErrors,
    reset,
    formState: { errors },
  } = useForm<ServiceFormInput, unknown, ServiceFormValues>({
    resolver: zodResolver(serviceFormSchema),
    defaultValues: {
      clientId: initialClient?.id ?? "",
      type: "",
      regionId: "",
      address: "",
      lat: "",
      lng: "",
      priority: meta.priorities.some((option) => option.value === "MEDIUM") ? "MEDIUM" : (meta.priorities[0]?.value ?? ""),
      careNotes: "",
      paymentMode: "",
      serviceDate: "",
      startTime: "",
      endTime: "",
      overnight: false,
      isSample: false,
      extensionApproved: false,
    },
  });

  // After a booking the page is left but kept, hidden: coming back must give an empty form that can book again.
  // (An unfinished form is left as it was.)
  useLayoutEffect(
    () => () => {
      if (!isLocked()) return;
      startAgain();
      reset();
      setClient(initialClient);
      setQuote(null);
    },
    [isLocked, startAgain, reset, initialClient],
  );

  const watched = useWatch({ control });
  const point = pointFrom(watched.lat, watched.lng);
  const currentQuote = quote && quote.key === quoteKey(watched) ? quote.result : null;

  function showErrors(error: { code: string; message: string; fields?: Record<string, string> }) {
    const { fields, formMessage: message } = splitFieldErrors(error, FIELDS);
    for (const [name, text] of Object.entries(fields)) setError(name as FieldName, { message: text });
    setFormMessage(message);
  }

  async function checkPrice() {
    setFormMessage(null);
    clearErrors(["startTime", "endTime", "overnight"]);
    if (!(await trigger([...QUOTE_FIELDS]))) return;
    const values = getValues();
    const input = {
      type: values.type,
      serviceDate: values.serviceDate,
      startTime: values.startTime,
      endTime: values.endTime,
      overnight: Boolean(values.overnight),
      extensionApproved: Boolean(values.extensionApproved),
    };
    setQuoting(true);
    const result = await run(() => quoteServiceAction(input), { refresh: false });
    setQuoting(false);
    if (!result.ok) return showErrors(result.error);
    for (const problem of result.data.errors) setError(problem.field, { message: problem.message });
    setQuote({ key: quoteKey(input), result: result.data });
  }

  async function onSubmit(values: ServiceFormValues) {
    if (isLocked()) return;
    setFormMessage(null);
    const key = keyForBooking();
    const result = await run(() => createServiceAction(values, key), { refresh: false });
    if (result.ok) {
      markBooked();
      toast.success(`${result.data.code} is booked.`);
      router.push(`/services/${result.data.id}`);
      return;
    }
    showErrors(result.error);
  }

  const ids = (name: FieldName, hint = false) => describedBy(name, { hint, error: errors[name]?.message });

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="grid max-w-5xl gap-6">
      {formMessage ? (
        <Alert variant="destructive" role="alert">
          <AlertDescription>{formMessage}</AlertDescription>
        </Alert>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle>Client</CardTitle>
          <CardDescription>Who the service is for. They see it in their app as soon as it is booked.</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-2">
            <Label htmlFor={fieldIds("clientId").input}>Client</Label>
            <ClientPicker
              value={client}
              onChange={(chosen) => {
                setClient(chosen);
                setValue("clientId", chosen?.id ?? "", { shouldValidate: chosen !== null });
              }}
              inputId={fieldIds("clientId").input}
              describedBy={errors.clientId ? fieldIds("clientId").error : undefined}
              invalid={Boolean(errors.clientId)}
            />
            {errors.clientId ? (
              <p id={fieldIds("clientId").error} role="alert" className="text-sm text-destructive">
                {errors.clientId.message}
              </p>
            ) : null}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>The service</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-5 sm:grid-cols-2">
          <Field name="type" label="Kind of service" error={errors.type?.message}>
            <NativeSelect {...ids("type")} {...register("type")}>
              <option value="">Choose the kind of service</option>
              {meta.serviceTypes.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </NativeSelect>
          </Field>
          <Field name="priority" label="Priority" error={errors.priority?.message}>
            <NativeSelect {...ids("priority")} {...register("priority")}>
              {meta.priorities.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </NativeSelect>
          </Field>
          <Field name="paymentMode" label="When the client pays" error={errors.paymentMode?.message}>
            <NativeSelect {...ids("paymentMode")} {...register("paymentMode")}>
              <option value="">Choose when they pay</option>
              {meta.paymentModes.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </NativeSelect>
          </Field>
          <div className="sm:col-span-2">
            <Field name="careNotes" label="Care notes" hint="What the technician should know: needs, routines, access to the home." error={errors.careNotes?.message}>
              <Textarea rows={4} maxLength={1000} {...ids("careNotes", true)} {...register("careNotes")} />
            </Field>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Where</CardTitle>
          <CardDescription>Type the address, then click the map where the home is – the technician navigates to the pin.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-5 sm:grid-cols-2">
          <Field name="regionId" label="Region" hint="Technicians from this region are suggested first." error={errors.regionId?.message}>
            <NativeSelect {...ids("regionId", true)} {...register("regionId")}>
              <option value="">Choose a region</option>
              {meta.regions.map((region) => (
                <option key={region.id} value={region.id}>
                  {region.name}
                </option>
              ))}
            </NativeSelect>
          </Field>
          <Field name="address" label="Address" error={errors.address?.message}>
            <Input autoComplete="off" maxLength={300} {...ids("address")} {...register("address")} />
          </Field>
          <div className="space-y-2 sm:col-span-2">
            <PinMap
              point={point}
              fallback={DEFAULT_MAP_CENTER}
              label="Map: click where the home is to place the pin"
              onPick={(picked) => {
                setValue("lat", picked.lat, { shouldValidate: true });
                setValue("lng", picked.lng, { shouldValidate: true });
              }}
            />
            <p className="text-sm text-muted-foreground">
              {point ? "Pin placed. Click the map again to move it, or type the numbers below." : "No pin yet. Click the map, or type the numbers below."}
            </p>
          </div>
          <Field name="lat" label="Latitude" error={errors.lat?.message}>
            <Input inputMode="decimal" autoComplete="off" {...ids("lat")} {...register("lat")} />
          </Field>
          <Field name="lng" label="Longitude" error={errors.lng?.message}>
            <Input inputMode="decimal" autoComplete="off" {...ids("lng")} {...register("lng")} />
          </Field>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>When</CardTitle>
          <CardDescription>{bookingWindowHint(meta.bookingWindow)} Times are India time.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-5 sm:grid-cols-3">
          <Field name="serviceDate" label="Date" error={errors.serviceDate?.message}>
            <Input type="date" min={todayInIndia()} {...ids("serviceDate")} {...register("serviceDate")} />
          </Field>
          <Field name="startTime" label="Start time" error={errors.startTime?.message}>
            <Input type="time" step={300} {...ids("startTime")} {...register("startTime")} />
          </Field>
          <Field name="endTime" label="End time" error={errors.endTime?.message}>
            <Input type="time" step={300} {...ids("endTime")} {...register("endTime")} />
          </Field>
          <SwitchField
            control={control}
            name="overnight"
            label="Overnight visit"
            hint="For a visit outside the day hours. It is priced separately and the technician is told."
            error={errors.overnight?.message}
          />
          <SwitchField
            control={control}
            name="extensionApproved"
            label="Approve a longer visit"
            hint="Allows a day visit longer than the usual limit. Only staff can approve this."
            error={errors.extensionApproved?.message}
          />
          <SwitchField
            control={control}
            name="isSample"
            label="Sample service"
            hint="A practice service led by a trainee: only trainees can be chosen to lead it."
            error={errors.isSample?.message}
          />
          <div className="flex flex-wrap items-center gap-4 sm:col-span-3">
            <Button type="button" variant="outline" onClick={() => void checkPrice()} disabled={quoting || pending}>
              <Calculator aria-hidden />
              {quoting ? "Checking…" : "Check price"}
            </Button>
            <div aria-live="polite">
              {currentQuote ? (
                currentQuote.ok && currentQuote.amountPaise !== null ? (
                  <p>
                    <span className="font-semibold">{formatRupees(currentQuote.amountPaise)}</span>{" "}
                    <span className="text-muted-foreground">
                      for {formatDuration(currentQuote.durationMinutes)} · {formatRange(currentQuote.startAt, currentQuote.endAt)}
                      {currentQuote.overnight ? " · overnight" : ""}
                    </span>
                  </p>
                ) : (
                  <p className="text-destructive">These times can’t be booked – see the messages above.</p>
                )
              ) : null}
            </div>
          </div>
        </CardContent>
      </Card>

      <div className="flex flex-wrap gap-3">
        <Button type="submit" disabled={pending || booked}>
          {pending && !quoting ? "Booking…" : "Book the service"}
        </Button>
        <Button asChild variant="outline">
          <Link href="/services">Cancel</Link>
        </Button>
      </div>
    </form>
  );
}

function SwitchField({
  control,
  name,
  label,
  hint,
  error,
}: {
  control: Control<ServiceFormInput, unknown, ServiceFormValues>;
  name: "overnight" | "extensionApproved" | "isSample";
  label: string;
  hint: string;
  error?: string | undefined;
}) {
  const ids = fieldIds(name);
  return (
    <div className="space-y-2">
      <div className="flex items-center gap-3">
        <Controller
          control={control}
          name={name}
          render={({ field }) => (
            <Switch
              checked={Boolean(field.value)}
              onCheckedChange={field.onChange}
              onBlur={field.onBlur}
              {...describedBy(name, { hint: true, error })}
            />
          )}
        />
        <Label htmlFor={ids.input}>{label}</Label>
      </div>
      <p id={ids.hint} className="text-sm text-muted-foreground">
        {hint}
      </p>
      {error ? (
        <p id={ids.error} role="alert" className="text-sm text-destructive">
          {error}
        </p>
      ) : null}
    </div>
  );
}
