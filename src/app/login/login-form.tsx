"use client";

import { useLayoutEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Eye, EyeOff, ShieldCheck } from "lucide-react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { LoaderOverlay } from "@/components/common/work-overlay";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { ApiErrorBody } from "@/types/api";

const schema = z.object({
  email: z.string().trim().min(1, "Enter your email."),
  password: z.string().min(1, "Enter your password."),
});
type Values = z.infer<typeof schema>;

export function LoginForm({ next, notice }: { next?: string; notice?: string | null }) {
  const router = useRouter();
  const [formError, setFormError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  // Stays true after a good sign-in, until the next page has taken over, so the loader never blinks off in between.
  const [leaving, setLeaving] = useState(false);
  const {
    register,
    handleSubmit,
    setError,
    resetField,
    formState: { errors, isSubmitting },
  } = useForm<Values>({ resolver: zodResolver(schema), defaultValues: { email: "", password: "" } });

  // The page is kept, hidden, after leaving it: coming back must not show the old loader or password.
  useLayoutEffect(
    () => () => {
      setLeaving(false);
      setFormError(null);
      resetField("password");
    },
    [resetField],
  );

  async function onSubmit(values: Values) {
    setFormError(null);
    try {
      const response = await fetch("/api/session/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...values, next }),
      });
      if (response.ok) {
        const { redirectTo } = (await response.json()) as { redirectTo: string };
        setLeaving(true);
        router.replace(redirectTo);
        router.refresh();
        return;
      }
      const body = (await response.json().catch(() => null)) as ApiErrorBody | null;
      const fields = body?.error.fields ?? {};
      for (const field of ["email", "password"] as const) {
        const message = fields[field];
        if (message) setError(field, { message });
      }
      setFormError(body?.error.message ?? "Something went wrong. Please try again.");
    } catch {
      setFormError("We can't reach S@H right now. Please check your connection and try again.");
    }
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-5">
      {isSubmitting || leaving ? <LoaderOverlay variant="login" label="Signing you in…" /> : null}
      {notice ? (
        <Alert role="status">
          <AlertDescription>{notice}</AlertDescription>
        </Alert>
      ) : null}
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

      <div className="space-y-2">
        <Label htmlFor="password">Password</Label>
        <div className="relative">
          <Input
            id="password"
            type={showPassword ? "text" : "password"}
            autoComplete="current-password"
            className="pr-11"
            aria-invalid={errors.password ? true : undefined}
            aria-describedby={errors.password ? "password-error" : undefined}
            {...register("password")}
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
        {errors.password ? (
          <p id="password-error" role="alert" className="text-sm text-destructive">
            {errors.password.message}
          </p>
        ) : null}
      </div>

      <p className="-mt-2 text-right text-sm">
        <Link href="/forgot-password" className="font-medium text-primary underline underline-offset-4">
          Forgot password?
        </Link>
      </p>

      <Button type="submit" className="w-full" size="lg" disabled={isSubmitting || leaving}>
        {isSubmitting || leaving ? "Signing in…" : "Sign in"}
      </Button>
      <p className="flex items-center justify-center gap-2 text-sm text-muted-foreground">
        <ShieldCheck aria-hidden className="size-4.5 text-primary" />
        Care you can count on
      </p>
    </form>
  );
}
