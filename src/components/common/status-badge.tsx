import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import type { Tone } from "./status-tones";

// Brand colours only. Every combination keeps text at 4.5:1 or better; red is reserved for "stopped".
const TONE_CLASSES: Record<Tone, string> = {
  waiting: "border-transparent bg-secondary text-secondary-foreground", // beige
  assigned: "border-transparent bg-[#c0c3b9]/70 text-foreground", // light sage
  active: "border-transparent bg-primary text-primary-foreground", // teal
  done: "border-transparent bg-foreground text-background", // ink
  paused: "border-foreground/40 bg-transparent text-foreground",
  stopped: "border-destructive bg-transparent text-foreground",
  paid: "border-transparent bg-primary text-primary-foreground",
  refund: "border-foreground/40 bg-secondary text-secondary-foreground",
};

export function StatusBadge({ label, tone, className }: { label: string; tone: Tone; className?: string }) {
  return (
    <Badge variant="outline" className={cn("whitespace-nowrap", TONE_CLASSES[tone], className)}>
      {label}
    </Badge>
  );
}
