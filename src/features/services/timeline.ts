import { labelOf } from "@/lib/labels";
import type { Meta, ServiceDetail } from "@/types/api";

// The steps a service has been through, for the "Progress" card (pure, unit-tested).

export type Step = { label: string; at: string | null; detail?: string | null; state: "done" | "now" | "stopped" | "later" };

/** Each step with its time. (Every single change, holds and resumes included, is in the activity log.) */
export function timelineSteps(service: Pick<ServiceDetail, "status" | "createdAt" | "primary" | "startedAt" | "completedAt" | "cancelledAt" | "cancelReason" | "cancelNote">, cancelReasons: Meta["cancelReasons"]): Step[] {
  const steps: Step[] = [
    { label: "Booked", at: service.createdAt, state: "done" },
    { label: service.primary ? `Assigned to ${service.primary.name}` : "Assigned", at: service.primary?.assignedAt ?? null, state: service.primary ? "done" : "later" },
    { label: "Started", at: service.startedAt, state: service.startedAt ? "done" : "later" },
  ];
  if (service.status === "ON_HOLD") steps.push({ label: "On hold – the client agreed to a pause", at: null, state: "now" });
  if (service.status === "CANCELLED") {
    const reason = service.cancelReason ? labelOf(cancelReasons, service.cancelReason) : null;
    steps.push({ label: "Cancelled", at: service.cancelledAt, detail: [reason, service.cancelNote].filter(Boolean).join(" – ") || null, state: "stopped" });
  } else {
    steps.push({ label: "Completed", at: service.completedAt, state: service.completedAt ? "done" : "later" });
  }
  // Steps that never happened before a cancellation aren't "still to come".
  return service.status === "CANCELLED" ? steps.filter((step) => step.state !== "later") : steps;
}
