"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { SahLoaderImage, type LoaderVariant } from "@/components/common/sah-loader";
import { subscribeToWork, workInProgress } from "@/lib/pending-work";

/** A call that finishes within this many milliseconds shows no loader at all, so quick saves don't flash. */
const SHOW_AFTER_MS = 300;

/** The full-page cover: a soft veil, the loader and a few words. It blocks clicks, so nothing is sent twice. */
export function LoaderOverlay({ variant = "work", label = "Working on it…" }: { variant?: LoaderVariant; label?: string }) {
  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-background/70 backdrop-blur-[2px]">
      <div role="status" aria-live="polite" aria-label={label} className="flex flex-col items-center gap-3 rounded-2xl bg-card/95 px-10 py-6 shadow-lg">
        <SahLoaderImage variant={variant} size={120} />
        <p aria-hidden className="text-sm text-muted-foreground">
          {label}
        </p>
      </div>
    </div>
  );
}

/** Covers the page while any change (booking, saving, assigning…) is on its way to the API. One of these sits in the root layout. */
export function WorkOverlay() {
  const busy = useSyncExternalStore(subscribeToWork, workInProgress, () => false);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (!busy) return;
    const timer = setTimeout(() => setVisible(true), SHOW_AFTER_MS);
    return () => {
      clearTimeout(timer);
      setVisible(false);
    };
  }, [busy]);

  return busy && visible ? <LoaderOverlay /> : null;
}
