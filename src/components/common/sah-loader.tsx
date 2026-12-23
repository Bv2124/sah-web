import { cn } from "@/lib/utils";

/**
 * The S@H loading animation – the one loader for the whole portal, and the same two as the phone app:
 *  - "login": the little house drawing itself, shown only while someone signs in.
 *  - "work": the house with a ring running round it, shown for everything else – a page or list loading, a booking
 *    being saved, any change sent to the API.
 * People who asked their computer for less motion get a still picture of the same house. Decoration only: the words
 * (`label`) are what a screen reader hears. Plain markup, so it works in server components and in loading.tsx.
 */
export type LoaderVariant = "login" | "work";

const FILES: Record<LoaderVariant, { moving: string; still: string }> = {
  login: { moving: "/loaders/sah-loader-login.webp", still: "/loaders/sah-loader-login-still.png" },
  work: { moving: "/loaders/sah-loader-work.webp", still: "/loaders/sah-loader-work-still.png" },
};

export function SahLoaderImage({ variant = "work", size = 96, className }: { variant?: LoaderVariant; size?: number; className?: string }) {
  const files = FILES[variant];
  return (
    <picture className={cn("inline-block shrink-0", className)} style={{ width: size, height: size }}>
      <source media="(prefers-reduced-motion: reduce)" srcSet={files.still} />
      <img src={files.moving} alt="" width={size} height={size} draggable={false} decoding="async" style={{ width: size, height: size }} />
    </picture>
  );
}

/** The loader with its words, centred in the space it is given (a page, a table, a card). */
export function SahLoader({
  variant = "work",
  size = 96,
  label = "Loading…",
  showLabel = true,
  className,
}: {
  variant?: LoaderVariant;
  size?: number;
  label?: string;
  /** Show the words under the picture (they are always there for screen readers). */
  showLabel?: boolean;
  className?: string;
}) {
  return (
    <div role="status" aria-label={label} className={cn("flex flex-col items-center justify-center gap-3 text-center", className)}>
      <SahLoaderImage variant={variant} size={size} />
      {showLabel ? <p aria-hidden className="text-sm text-muted-foreground">{label}</p> : null}
    </div>
  );
}
