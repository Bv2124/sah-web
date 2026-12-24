"use client";

import { useLayoutEffect, useState } from "react";
import Link from "next/link";
import { zodResolver } from "@hookform/resolvers/zod";
import { Check, Copy, KeyRound } from "lucide-react";
import { useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { Field, describedBy } from "@/components/common/field";
import { NativeSelect } from "@/components/common/native-select";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { splitFieldErrors } from "@/lib/form-errors";
import { useAction } from "@/lib/use-action";
import type { CreatedUser } from "@/types/api";
import { createPersonAction } from "../actions";
import { onboardSchema, type OnboardValues } from "../schemas";

const FIELDS = ["name", "email", "phone", "regionId", "role"] as const;

/**
 * "Add a trainee" (and, for an administrator, "add a coordinator"). The temporary password is shown once, here, and nowhere else.
 * `role` fixes the role and hides the choice (Settings → Coordinators uses it); `cancelHref` is where Cancel goes.
 */
export function OnboardForm({
  regions,
  canAddCoordinator,
  role: fixedRole,
  cancelHref = "/people?tab=trainees",
}: {
  regions: { id: string; name: string }[];
  canAddCoordinator: boolean;
  role?: OnboardValues["role"];
  cancelHref?: string;
}) {
  const [created, setCreated] = useState<CreatedUser | null>(null);
  const [formMessage, setFormMessage] = useState<string | null>(null);
  const { run, pending } = useAction();
  const {
    register,
    handleSubmit,
    setError,
    reset,
    control,
    formState: { errors },
  } = useForm<OnboardValues>({
    resolver: zodResolver(onboardSchema),
    defaultValues: { name: "", email: "", phone: "", regionId: "", role: fixedRole ?? "TRAINEE" },
  });
  const role = useWatch({ control, name: "role" });

  // Next keeps a page you leave hidden rather than removing it, so the "shown once" password is dropped on leaving.
  useLayoutEffect(
    () => () => {
      setCreated(null);
      reset();
    },
    [reset],
  );

  async function onSubmit(values: OnboardValues) {
    setFormMessage(null);
    const result = await run(() => createPersonAction(values), { refresh: false });
    if (result.ok) {
      setCreated(result.data);
      return;
    }
    const { fields, formMessage: message } = splitFieldErrors(result.error, FIELDS);
    for (const [name, text] of Object.entries(fields)) setError(name as (typeof FIELDS)[number], { message: text });
    setFormMessage(message);
  }

  if (created) {
    return (
      <CreatedCard
        created={created}
        onAddAnother={() => {
          setCreated(null);
          reset();
        }}
      />
    );
  }

  return (
    <Card className="max-w-2xl">
      <CardHeader>
        <CardTitle>{role === "COORDINATOR" ? "New coordinator" : "New trainee"}</CardTitle>
        <CardDescription>
          We make a temporary password for them and show it to you once. They sign in with it and can change it from their profile.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-5">
          {formMessage ? (
            <Alert variant="destructive" role="alert">
              <AlertDescription>{formMessage}</AlertDescription>
            </Alert>
          ) : null}

          {canAddCoordinator && !fixedRole ? (
            <Field name="role" label="Role" error={errors.role?.message}>
              <NativeSelect {...describedBy("role", { error: errors.role?.message })} {...register("role")}>
                <option value="TRAINEE">Trainee</option>
                <option value="COORDINATOR">Coordinator</option>
              </NativeSelect>
            </Field>
          ) : null}

          <Field name="name" label="Full name" error={errors.name?.message}>
            <Input autoComplete="off" autoFocus {...describedBy("name", { error: errors.name?.message })} {...register("name")} />
          </Field>
          <div className="grid gap-5 sm:grid-cols-2">
            <Field name="email" label="Email" error={errors.email?.message}>
              <Input type="email" autoComplete="off" {...describedBy("email", { error: errors.email?.message })} {...register("email")} />
            </Field>
            <Field name="phone" label="Mobile number" hint="An Indian mobile number." error={errors.phone?.message}>
              <Input type="tel" autoComplete="off" {...describedBy("phone", { hint: true, error: errors.phone?.message })} {...register("phone")} />
            </Field>
          </div>
          <Field
            name="regionId"
            label={role === "COORDINATOR" ? "Region (optional)" : "Region"}
            hint={role === "COORDINATOR" ? "Leave empty for a coordinator who looks after every region." : "Services are matched to people by region."}
            error={errors.regionId?.message}
          >
            <NativeSelect {...describedBy("regionId", { hint: true, error: errors.regionId?.message })} {...register("regionId")}>
              <option value="">{role === "COORDINATOR" ? "No region" : "Choose a region"}</option>
              {regions.map((region) => (
                <option key={region.id} value={region.id}>
                  {region.name}
                </option>
              ))}
            </NativeSelect>
          </Field>

          <div className="flex flex-wrap gap-3">
            <Button type="submit" disabled={pending}>
              {pending ? "Creating…" : role === "COORDINATOR" ? "Create coordinator" : "Create trainee"}
            </Button>
            <Button asChild variant="outline">
              <Link href={cancelHref}>Cancel</Link>
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}

function CreatedCard({ created, onAddAnother }: { created: CreatedUser; onAddAnother: () => void }) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(created.temporaryPassword);
      setCopied(true);
      toast.success("Password copied.");
    } catch {
      toast.error("We couldn't copy it. Select the password and copy it by hand.");
    }
  }

  return (
    <Card className="max-w-2xl">
      <CardHeader>
        <CardTitle>{created.user.name}’s account is ready</CardTitle>
        <CardDescription>Give them this email and temporary password. They sign in with the S@H app.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        <dl className="grid gap-1 text-sm sm:grid-cols-[8rem_1fr]">
          <dt className="text-muted-foreground">Email</dt>
          <dd className="font-medium">{created.user.email}</dd>
          <dt className="text-muted-foreground">Temporary password</dt>
          <dd>
            <code className="rounded-md bg-muted px-2 py-1 font-mono text-base font-semibold tracking-wide select-all">
              {created.temporaryPassword}
            </code>
          </dd>
        </dl>
        <Alert>
          <KeyRound aria-hidden />
          <AlertTitle>This password is shown only once</AlertTitle>
          <AlertDescription>
            We don’t keep a readable copy, so once you leave this page it can’t be shown again. Copy it now and pass it to {created.user.name}.
          </AlertDescription>
        </Alert>
        <div className="flex flex-wrap gap-3">
          <Button type="button" onClick={copy}>
            {copied ? <Check aria-hidden /> : <Copy aria-hidden />}
            {copied ? "Copied" : "Copy password"}
          </Button>
          <Button asChild variant="outline">
            <Link href={`/people/${created.user.id}`}>Open {created.user.name}</Link>
          </Button>
          <Button type="button" variant="ghost" onClick={onAddAnother}>
            Add another person
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
