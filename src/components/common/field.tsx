import type { ReactNode } from "react";
import { Label } from "@/components/ui/label";

/**
 * One form field: label, the control, an optional hint and the error message, wired together for screen readers
 * (the control gets `aria-describedby` from the ids returned by `fieldIds`). The error is words, never just a red border.
 */
export function fieldIds(name: string) {
  return { input: `field-${name}`, hint: `field-${name}-hint`, error: `field-${name}-error` };
}

export function Field({
  name,
  label,
  error,
  hint,
  children,
}: {
  name: string;
  label: string;
  error?: string | undefined;
  hint?: string;
  children: ReactNode;
}) {
  const ids = fieldIds(name);
  return (
    <div className="space-y-2">
      <Label htmlFor={ids.input}>{label}</Label>
      {children}
      {hint ? (
        <p id={ids.hint} className="text-sm text-muted-foreground">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={ids.error} role="alert" className="text-sm text-destructive">
          {error}
        </p>
      ) : null}
    </div>
  );
}

/** The `aria-*` props a control needs to point at its hint and error. */
export function describedBy(name: string, { hint, error }: { hint?: boolean; error?: string | undefined }) {
  const ids = fieldIds(name);
  const parts = [hint ? ids.hint : null, error ? ids.error : null].filter(Boolean);
  return {
    id: ids.input,
    "aria-invalid": error ? true : undefined,
    "aria-describedby": parts.length > 0 ? parts.join(" ") : undefined,
  } as const;
}
