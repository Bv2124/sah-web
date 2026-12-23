"use client";

import { useState } from "react";
import Link from "next/link";
import { zodResolver } from "@hookform/resolvers/zod";
import { Eye, EyeOff } from "lucide-react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { Illustration } from "@/components/brand/illustration";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { ApiErrorBody } from "@/types/api";

// The same rules as the API (it has the last word): 8–72 bytes, a letter and a number.
const schema = z
  .object({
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

export function ResetPasswordForm({ token }: { token: string }) {
  const [formError, setFormError] = useState<string | null>(null);
  const [linkProblem, setLinkProblem] = useState(token === "");
  const [done, setDone] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<Values>({ resolver: zodResolver(schema), defaultValues: { newPassword: "", confirm: "" } });

  async function onSubmit(values: Values) {
    setFormError(null);
    try {
      const response = await fetch("/api/session/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, newPassword: values.newPassword }),
      });
      if (response.ok) {
        setDone(true);
        return;
      }
      const body = (await response.json().catch(() => null)) as ApiErrorBody | null;
      if (body?.error.code === "RESET_LINK_INVALID") {
        setLinkProblem(true);
        return;
      }
      const message = body?.error.fields?.newPassword;
      if (message) setError("newPassword", { message });
      setFormError(body?.error.message ?? "Something went wrong. Please try again.");
    } catch {
      setFormError("We can't reach S@H right now. Please check your connection and try again.");
    }
  }

  if (done) {
    return (
      <div role="status" className="flex flex-col items-center gap-4 text-center">
        <Illustration name="check" size={150} />
        <div className="space-y-1">
          <p className="font-serif text-lg font-semibold">Your password is changed</p>
          <p className="text-sm text-muted-foreground">For your safety you&apos;ve been signed out everywhere. Sign in with your new password.</p>
        </div>
        <Button asChild size="lg" className="w-full">
          <Link href="/login">Sign in</Link>
        </Button>
      </div>
    );
  }

  if (linkProblem) {
    return (
      <div role="alert" className="flex flex-col items-center gap-4 text-center">
        <Illustration name="hourglass" size={150} />
        <div className="space-y-1">
          <p className="font-serif text-lg font-semibold">This link can&apos;t be used</p>
          <p className="text-sm text-muted-foreground">It has expired, was already used, or isn&apos;t complete. Ask for a new one – it only takes a moment.</p>
        </div>
        <div className="flex w-full flex-col gap-2">
          <Button asChild size="lg">
            <Link href="/forgot-password">Send me a new link</Link>
          </Button>
          <Button asChild variant="outline" size="lg">
            <Link href="/login">Back to sign in</Link>
          </Button>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-5">
      {formError ? (
        <Alert variant="destructive" role="alert">
          <AlertDescription>{formError}</AlertDescription>
        </Alert>
      ) : null}

      <div className="space-y-2">
        <Label htmlFor="newPassword">New password</Label>
        <div className="relative">
          <Input
            id="newPassword"
            type={showPassword ? "text" : "password"}
            autoComplete="new-password"
            autoFocus
            className="pr-11"
            aria-invalid={errors.newPassword ? true : undefined}
            aria-describedby={errors.newPassword ? "newPassword-error" : undefined}
            {...register("newPassword")}
          />
          <button
            type="button"
            onClick={() => setShowPassword((shown) => !shown)}
            aria-label={showPassword ? "Hide password" : "Show password"}
            aria-pressed={showPassword}
            className="absolute inset-y-0 right-0 flex w-11 items-center justify-center rounded-r-md text-primary hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-[-2px]"
          >
            {showPassword ? <EyeOff aria-hidden className="size-5" /> : <Eye aria-hidden className="size-5" />}
          </button>
        </div>
        {errors.newPassword ? (
          <p id="newPassword-error" role="alert" className="text-sm text-destructive">
            {errors.newPassword.message}
          </p>
        ) : null}
      </div>

      <div className="space-y-2">
        <Label htmlFor="confirm">Type it again</Label>
        <Input
          id="confirm"
          type={showPassword ? "text" : "password"}
          autoComplete="new-password"
          aria-invalid={errors.confirm ? true : undefined}
          aria-describedby={errors.confirm ? "confirm-error" : undefined}
          {...register("confirm")}
        />
        {errors.confirm ? (
          <p id="confirm-error" role="alert" className="text-sm text-destructive">
            {errors.confirm.message}
          </p>
        ) : null}
      </div>

      <Button type="submit" className="w-full" size="lg" disabled={isSubmitting}>
        {isSubmitting ? "Saving…" : "Save new password"}
      </Button>
    </form>
  );
}
