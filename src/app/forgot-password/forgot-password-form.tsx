"use client";

import { useState } from "react";
import Link from "next/link";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { Illustration } from "@/components/brand/illustration";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { ApiErrorBody } from "@/types/api";

const schema = z.object({ email: z.string().trim().min(1, "Enter your email.") });
type Values = z.infer<typeof schema>;

export function ForgotPasswordForm() {
  const [formError, setFormError] = useState<string | null>(null);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<Values>({ resolver: zodResolver(schema), defaultValues: { email: "" } });

  async function onSubmit(values: Values) {
    setFormError(null);
    try {
      const response = await fetch("/api/session/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });
      if (response.ok) {
        setSentTo(values.email);
        return;
      }
      const body = (await response.json().catch(() => null)) as ApiErrorBody | null;
      const message = body?.error.fields?.email;
      if (message) setError("email", { message });
      setFormError(body?.error.message ?? "Something went wrong. Please try again.");
    } catch {
      setFormError("We can't reach S@H right now. Please check your connection and try again.");
    }
  }

  // The same words whether or not the email has an account: the page must never reveal who does.
  if (sentTo) {
    return (
      <div role="status" className="flex flex-col items-center gap-4 text-center">
        <Illustration name="check" size={150} />
        <div className="space-y-1">
          <p className="font-serif text-lg font-semibold">Check your inbox</p>
          <p className="text-sm text-muted-foreground">
            If <span className="font-medium text-foreground">{sentTo}</span> has an S@H account, we&apos;ve sent a link to choose a new password. It works once and
            stops working after an hour.
          </p>
          <p className="text-sm text-muted-foreground">Nothing there? Check your spam folder, or try again.</p>
        </div>
        <div className="flex w-full flex-col gap-2">
          <Button asChild size="lg">
            <Link href="/login">Back to sign in</Link>
          </Button>
          <Button type="button" variant="outline" size="lg" onClick={() => setSentTo(null)}>
            Use a different email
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
        <Label htmlFor="email">Email</Label>
        <Input
          id="email"
          type="email"
          autoComplete="username"
          autoFocus
          aria-invalid={errors.email ? true : undefined}
          aria-describedby={errors.email ? "email-error" : undefined}
          {...register("email")}
        />
        {errors.email ? (
          <p id="email-error" role="alert" className="text-sm text-destructive">
            {errors.email.message}
          </p>
        ) : null}
      </div>
      <Button type="submit" className="w-full" size="lg" disabled={isSubmitting}>
        {isSubmitting ? "Sending…" : "Send reset link"}
      </Button>
      <p className="text-center text-sm">
        <Link href="/login" className="font-medium text-primary underline underline-offset-4">
          Back to sign in
        </Link>
      </p>
    </form>
  );
}
