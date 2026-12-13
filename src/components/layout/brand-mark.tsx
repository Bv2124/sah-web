import { Heart } from "lucide-react";
import { cn } from "@/lib/utils";

/** The S@H wordmark. The heart is the one place the brand's heart red is used for decoration. */
export function BrandMark({ className, tone = "ink" }: { className?: string; tone?: "ink" | "paper" }) {
  return (
    <span className={cn("inline-flex items-center gap-2 text-xl font-semibold tracking-tight", tone === "paper" ? "text-sidebar-foreground" : "text-foreground", className)}>
      {/* The exact brand heart red: decoration, so it doesn't need the darker text step that --destructive uses. */}
      <Heart aria-hidden className="size-5 fill-[#d93a48] text-[#d93a48]" />
      S@H
    </span>
  );
}
