import { Heart } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * The S@H wordmark.
 * - `tone="ink"` (on paper – sign-in, not-found, …): the serif wordmark with the "@" in the exact brand heart red, and
 *   optionally "Service at Home" beneath it. The "@" is large decoration, so it doesn't need the darker text step that
 *   `--destructive` uses.
 * - `tone="paper"` (on the dark ink menu or share image): heart red on ink is too faint to read as a letter, so the
 *   mark is a heart followed by the plain letters.
 */
export function BrandMark({ className, tone = "ink", tagline = false }: { className?: string; tone?: "ink" | "paper"; tagline?: boolean }) {
  if (tone === "paper") {
    return (
      <span className={cn("inline-flex items-center gap-2 text-xl font-semibold tracking-tight text-sidebar-foreground", className)}>
        <Heart aria-hidden className="size-5 fill-[#d93a48] text-[#d93a48]" />
        S@H
      </span>
    );
  }
  return (
    <span role="img" aria-label="S at H, Service at Home" className="inline-flex flex-col items-center gap-1 leading-none">
      <span aria-hidden className={cn("font-serif text-xl font-bold tracking-wider text-foreground", className)}>
        S<span className="text-[#d93a48]">@</span>H
      </span>
      {tagline ? (
        <span aria-hidden className="text-sm font-medium tracking-wide text-primary">
          Service at Home
        </span>
      ) : null}
    </span>
  );
}
