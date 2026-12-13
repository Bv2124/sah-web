"use client";

import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useAction } from "@/lib/use-action";
import type { TrainingModule } from "@/types/api";
import { updateModuleAction } from "../actions";

/** Switch a training off (so it can't be given to anyone new) or back on. Nothing is deleted and trainees keep their history. */
export function ModuleSwitchButton({ module }: { module: TrainingModule }) {
  const { run, pending } = useAction();
  async function toggle() {
    const result = await run(() => updateModuleAction(module.id, { isActive: !module.isActive }), {
      success: module.isActive ? "Training turned off." : "Training turned on.",
    });
    if (!result.ok) toast.error(result.error.message);
  }
  return (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      disabled={pending}
      onClick={toggle}
      // Every row has this button; the name says which training it is for.
      aria-label={`${module.isActive ? "Turn off" : "Turn on"} ${module.title}`}
    >
      {module.isActive ? "Turn off" : "Turn on"}
    </Button>
  );
}
