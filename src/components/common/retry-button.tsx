"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { RotateCw } from "lucide-react";
import { SahLoaderImage } from "@/components/common/sah-loader";
import { Button } from "@/components/ui/button";

/**
 * "Try again" for a part of a page that couldn't load: asks the server for the page's data once more, keeping what is
 * already on screen (filters, scroll position) – the same as reloading, without losing the place.
 */
export function RetryButton({ size = "default", label = "Try again" }: { size?: "default" | "sm"; label?: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  return (
    <Button type="button" variant="outline" size={size} disabled={pending} onClick={() => startTransition(() => router.refresh())}>
      {pending ? <SahLoaderImage size={20} /> : <RotateCw aria-hidden />}
      {pending ? "Trying again…" : label}
    </Button>
  );
}
