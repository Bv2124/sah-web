"use client";

import { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { Plus } from "lucide-react";
import { useForm } from "react-hook-form";
import { Field, describedBy } from "@/components/common/field";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { splitFieldErrors } from "@/lib/form-errors";
import { useAction } from "@/lib/use-action";
import { createRegionAction } from "../actions";
import { REGION_NAME_MAX, regionNameSchema, type RegionNameFormValues, type RegionNameValues } from "../schemas";

const FIELDS = ["name"] as const;

/** "Add region": one name. It starts switched on, so clients can choose it straight away. */
export function AddRegionForm() {
  const [formMessage, setFormMessage] = useState<string | null>(null);
  const { run, pending } = useAction();
  const {
    register,
    handleSubmit,
    setError,
    reset,
    formState: { errors },
  } = useForm<RegionNameFormValues, unknown, RegionNameValues>({ resolver: zodResolver(regionNameSchema), defaultValues: { name: "" } });

  async function onSubmit(values: RegionNameValues) {
    setFormMessage(null);
    const result = await run(() => createRegionAction(values), { success: `${values.name} added.` });
    if (result.ok) {
      reset({ name: "" });
      return;
    }
    const { fields, formMessage: message } = splitFieldErrors(result.error, FIELDS);
    for (const [name, text] of Object.entries(fields)) setError(name as (typeof FIELDS)[number], { message: text });
    setFormMessage(message);
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
      {formMessage ? (
        <Alert variant="destructive" role="alert">
          <AlertDescription>{formMessage}</AlertDescription>
        </Alert>
      ) : null}
      <div className="grid gap-4 sm:grid-cols-[minmax(0,24rem)_auto] sm:items-start">
        <Field name="name" label="New region" hint="For example: North Hills. Clients see this name when they book." error={errors.name?.message}>
          <Input autoComplete="off" maxLength={REGION_NAME_MAX + 20} {...describedBy("name", { hint: true, error: errors.name?.message })} {...register("name")} />
        </Field>
        <Button type="submit" disabled={pending} className="sm:mt-8">
          <Plus aria-hidden />
          {pending ? "Adding…" : "Add region"}
        </Button>
      </div>
    </form>
  );
}
