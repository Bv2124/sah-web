"use client";

import { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { ApiErrorBody } from "@/types/api";

// The same rules as the API (it has the last word): 8–72 bytes, a letter and a number.
const schema = z
  .object({
    currentPassword: z.string().min(1, "Enter the temporary password."),
    newPassword: z
      .string()
      .min(8, "Use at least 8 characters.")
      .refine((p) => new TextEncoder().encode(p).length <= 72, "Use 72 characters or fewer.")
      .refine((p) => /[A-Za-z]/.test(p), "Include at least one letter.")
      .refine((p) => /\d/.test(p), "Include at least one number."),
    confirm: z.string().min(1, "Type the new password again."),
  })
  .refine((values) => values.newPassword === values.confirm, { path: ["confirm"], message: "The two passwords don't match." });
type Values = z.infer<typeof schema>;

const FIELDS = [
  { name: "currentPassword", label: "Temporary password", autoComplete: "current-password" },
  { name: "newPassword", label: "New password", autoComplete: "new-password" },
  { name: "confirm", label: "Type it again", autoComplete: "new-password" },
] as const;

export function ChangePasswordForm({ home }: { home: string }) {
  const [formError, setFormError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<Values>({ resolver: zodResolver(schema), defaultValues: { currentPassword: "", newPassword: "", confirm: "" } });

  async function onSubmit({ currentPassword, newPassword }: Values) {
    setFormError(null);
    try {
      const response = await fetch("/api/session/change-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      if (response.ok) {
        window.location.assign(home); // a full load, so nothing rendered for the old state is kept
        return;
      }
      const body = (await response.json().catch(() => null)) as ApiErrorBody | null;
      for (const name of ["currentPassword", "newPassword"] as const) {
        const message = body?.error.fields?.[name];
        if (message) setError(name, { message });
      }
      setFormError(body?.error.message ?? "Something went wrong. Please try again.");
    } catch {
      setFormError("We can't reach S@H right now. Please check your connection and try again.");
    }
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-5">
      {formError ? (
        <Alert variant="destructive" role="alert">
          <AlertDescription>{formError}</AlertDescription>
        </Alert>
      ) : null}

      {FIELDS.map(({ name, label, autoComplete }) => (
        <div key={name} className="space-y-2">
          <Label htmlFor={name}>{label}</Label>
          <Input
            id={name}
            type={showPassword ? "text" : "password"}
            autoComplete={autoComplete}
            aria-invalid={errors[name] ? true : undefined}
            aria-describedby={errors[name] ? `${name}-error` : undefined}
            {...register(name)}
          />
          {errors[name] ? (
            <p id={`${name}-error`} role="alert" className="text-sm text-destructive">
              {errors[name]?.message}
            </p>
          ) : null}
        </div>
      ))}

      <label className="flex min-h-11 items-center gap-2 text-sm">
        <input type="checkbox" checked={showPassword} onChange={(e) => setShowPassword(e.target.checked)} className="size-4" />
        Show passwords
      </label>

      <Button type="submit" className="w-full" size="lg" disabled={isSubmitting}>
        {isSubmitting ? "Saving…" : "Save new password"}
      </Button>
    </form>
  );
}
