"use client";

import { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { Field, describedBy } from "@/components/common/field";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { splitFieldErrors } from "@/lib/form-errors";
import { useAction } from "@/lib/use-action";
import { renameRegionAction } from "../actions";
import { REGION_NAME_MAX, regionNameSchema, type RegionNameFormValues, type RegionNameValues } from "../schemas";

const FIELDS = ["name"] as const;

/** Rename a region. Its people and services keep it; booking forms and filters show the new name. */
export function RenameRegionDialog({ region }: { region: { id: string; name: string } }) {
  const [open, setOpen] = useState(false);
  const [formMessage, setFormMessage] = useState<string | null>(null);
  const { run, pending } = useAction();
  const {
    register,
    handleSubmit,
    setError,
    reset,
    formState: { errors },
  } = useForm<RegionNameFormValues, unknown, RegionNameValues>({ resolver: zodResolver(regionNameSchema), defaultValues: { name: region.name } });

  async function onSubmit(values: RegionNameValues) {
    setFormMessage(null);
    if (values.name === region.name) {
      setOpen(false); // nothing to change
      return;
    }
    const result = await run(() => renameRegionAction(region.id, values), { success: `Renamed to ${values.name}.` });
    if (result.ok) {
      setOpen(false);
      return;
    }
    const { fields, formMessage: message } = splitFieldErrors(result.error, FIELDS);
    for (const [name, text] of Object.entries(fields)) setError(name as (typeof FIELDS)[number], { message: text });
    setFormMessage(message);
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (pending) return;
        setOpen(next);
        setFormMessage(null);
        reset({ name: region.name });
      }}
    >
      <DialogTrigger asChild>
        <Button type="button" variant="outline" size="sm" aria-label={`Rename ${region.name}`}>
          Rename
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Rename {region.name}</DialogTitle>
          <DialogDescription>Its people and services stay in it. Booking forms and filters show the new name.</DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
          {formMessage ? (
            <Alert variant="destructive" role="alert">
              <AlertDescription>{formMessage}</AlertDescription>
            </Alert>
          ) : null}
          <Field name="name" label="Name" hint={`2 to ${REGION_NAME_MAX} characters.`} error={errors.name?.message}>
            <Input autoComplete="off" maxLength={REGION_NAME_MAX + 20} {...describedBy("name", { hint: true, error: errors.name?.message })} {...register("name")} />
          </Field>
          <DialogFooter>
            <Button type="button" variant="outline" disabled={pending} onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={pending}>
              {pending ? "Saving…" : "Save name"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
