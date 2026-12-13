"use client";

import { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { Field, describedBy } from "@/components/common/field";
import { NativeSelect } from "@/components/common/native-select";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { splitFieldErrors } from "@/lib/form-errors";
import { useAction } from "@/lib/use-action";
import type { Option, Role, UserItem } from "@/types/api";
import { updatePersonAction } from "../actions";
import { EDITABLE_ROLES } from "../schemas";
import { profileDiff, profileFormSchema, type ProfileFormValues } from "../profile-form";

const FIELDS = ["name", "phone", "regionId", "role"] as const;

/** Name, phone, region and (for an administrator) role. Only what changed is sent; the API says if a change isn't allowed. */
export function EditProfileForm({
  person,
  regions,
  roles,
  canChangeRole,
}: {
  person: UserItem;
  regions: { id: string; name: string }[];
  roles: readonly Option[];
  canChangeRole: boolean;
}) {
  const [formMessage, setFormMessage] = useState<string | null>(null);
  const { run, pending } = useAction();
  const initial: ProfileFormValues = { name: person.name, phone: person.phone, regionId: person.regionId ?? "", role: person.role };
  const {
    register,
    handleSubmit,
    setError,
    reset,
    formState: { errors, isDirty },
  } = useForm<ProfileFormValues>({ resolver: zodResolver(profileFormSchema), defaultValues: initial });

  // The person's current region may have been retired since; keep it selectable so saving doesn't silently move them.
  const hasRetiredRegion = person.region !== null && !regions.some((region) => region.id === person.region?.id);
  const roleOptions: { value: Role; label: string }[] = [
    ...EDITABLE_ROLES.map((value) => ({ value: value as Role, label: roles.find((role) => role.value === value)?.label ?? value })),
  ];
  if (!roleOptions.some((option) => option.value === person.role)) {
    roleOptions.unshift({ value: person.role, label: roles.find((role) => role.value === person.role)?.label ?? person.role });
  }

  async function onSubmit(values: ProfileFormValues) {
    setFormMessage(null);
    const changes = profileDiff(initial, values, canChangeRole);
    if (!changes) {
      toast.info("Nothing to save – you haven't changed anything.");
      return;
    }
    const result = await run(() => updatePersonAction(person.id, changes), { success: "Saved." });
    if (result.ok) {
      reset({ name: result.data.name, phone: result.data.phone, regionId: result.data.regionId ?? "", role: result.data.role });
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
      <Field name="name" label="Full name" error={errors.name?.message}>
        <Input autoComplete="off" {...describedBy("name", { error: errors.name?.message })} {...register("name")} />
      </Field>
      <Field name="phone" label="Mobile number" error={errors.phone?.message}>
        <Input type="tel" autoComplete="off" {...describedBy("phone", { error: errors.phone?.message })} {...register("phone")} />
      </Field>
      <Field name="regionId" label="Region" error={errors.regionId?.message}>
        <NativeSelect {...describedBy("regionId", { error: errors.regionId?.message })} {...register("regionId")}>
          <option value="">No region</option>
          {hasRetiredRegion && person.region ? <option value={person.region.id}>{person.region.name} (no longer in use)</option> : null}
          {regions.map((region) => (
            <option key={region.id} value={region.id}>
              {region.name}
            </option>
          ))}
        </NativeSelect>
      </Field>
      {canChangeRole ? (
        <Field
          name="role"
          label="Role"
          hint="A technician is a trainee who has been promoted, so use Promote for that. Changing a role signs the person out."
          error={errors.role?.message}
        >
          <NativeSelect {...describedBy("role", { hint: true, error: errors.role?.message })} {...register("role")}>
            {roleOptions.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </NativeSelect>
        </Field>
      ) : null}
      <div className="flex gap-3">
        <Button type="submit" disabled={pending || !isDirty}>
          {pending ? "Saving…" : "Save changes"}
        </Button>
        {isDirty ? (
          <Button type="button" variant="ghost" disabled={pending} onClick={() => reset(initial)}>
            Undo
          </Button>
        ) : null}
      </div>
    </form>
  );
}
