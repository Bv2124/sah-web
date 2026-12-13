"use client";

import { useState, type ReactNode } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { Field, describedBy } from "@/components/common/field";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { splitFieldErrors } from "@/lib/form-errors";
import { useAction } from "@/lib/use-action";
import type { TrainingModule } from "@/types/api";
import { createModuleAction, updateModuleAction } from "../actions";
import { moduleSchema, type ModuleFormValues, type ModuleValues } from "../schemas";

const FIELDS = ["title", "description", "durationMinutes"] as const;

/** Add a training module, or (when `module` is given) edit one. */
export function ModuleFormDialog({ module, trigger }: { module?: TrainingModule; trigger: ReactNode }) {
  const [open, setOpen] = useState(false);
  const [formMessage, setFormMessage] = useState<string | null>(null);
  const { run, pending } = useAction();
  const editing = module !== undefined;
  const current = (): ModuleFormValues => ({
    title: module?.title ?? "",
    description: module?.description ?? "",
    durationMinutes: module?.durationMinutes ?? 60,
  });
  const {
    register,
    handleSubmit,
    setError,
    reset,
    formState: { errors },
  } = useForm<ModuleFormValues, unknown, ModuleValues>({
    resolver: zodResolver(moduleSchema),
    defaultValues: current(),
  });

  async function onSubmit(values: ModuleValues) {
    setFormMessage(null);
    const result = await run(() => (module ? updateModuleAction(module.id, values) : createModuleAction(values)), {
      success: editing ? "Training saved." : "Training added.",
    });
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
        // Start from what the training looks like now (the page may have refreshed since this form was first made).
        reset(current());
      }}
    >
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{editing ? "Edit training" : "Add a training"}</DialogTitle>
          <DialogDescription>
            {editing ? "Changes show for everyone who has this training." : "Once it's added you can give it to trainees on a date."}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
          {formMessage ? (
            <Alert variant="destructive" role="alert">
              <AlertDescription>{formMessage}</AlertDescription>
            </Alert>
          ) : null}
          <Field name="title" label="Title" error={errors.title?.message}>
            <Input autoComplete="off" {...describedBy("title", { error: errors.title?.message })} {...register("title")} />
          </Field>
          <Field name="description" label="What it covers" error={errors.description?.message}>
            <Textarea rows={4} {...describedBy("description", { error: errors.description?.message })} {...register("description")} />
          </Field>
          <Field name="durationMinutes" label="Length in minutes" hint="Between 5 and 600." error={errors.durationMinutes?.message}>
            <Input
              type="number"
              inputMode="numeric"
              min={5}
              max={600}
              {...describedBy("durationMinutes", { hint: true, error: errors.durationMinutes?.message })}
              {...register("durationMinutes")}
            />
          </Field>
          <DialogFooter>
            <Button type="button" variant="outline" disabled={pending} onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={pending}>
              {pending ? "Saving…" : editing ? "Save" : "Add training"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
