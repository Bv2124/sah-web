// The figures of docs/SPEC.md §12 as the dashboard shows them: each named in words, with a line saying what it counts.
// The labels end with the period ("Scheduled today", "Completed this week"), so a figure always says which days it covers.
import { formatRupees } from "@/lib/format";
import type { ReportSummary } from "@/types/api";
import { countOf, formatCount } from "./numbers";

export interface Figure {
  label: string;
  value: string;
  /** A second, smaller line under the value: "from 3 payments". */
  detail?: string;
  /** What the figure counts, in a sentence. */
  hint: string;
}

/** The figures for the chosen dates. `period` ends each label: "today", "this week", "on Wed 9 Dec", "in this period". */
export function rangeFigures(summary: Pick<ReportSummary, "scheduled" | "completed" | "cancelled" | "received">, period: string): Figure[] {
  return [
    { label: `Scheduled ${period}`, value: formatCount(summary.scheduled), hint: `Booked to start ${period}. Cancelled services don't count.` },
    { label: `Completed ${period}`, value: formatCount(summary.completed), hint: `Finished ${period}, whenever they started.` },
    { label: `Cancelled ${period}`, value: formatCount(summary.cancelled), hint: `Called off ${period}, whenever they were due.` },
    {
      label: `Payments received ${period}`,
      value: formatRupees(summary.received.amountPaise),
      detail: `from ${countOf(summary.received.count, "payment", "payments")}`,
      hint: `Paid ${period}, online or in cash. A payment refunded later no longer counts.`,
    },
  ];
}

/** The figures for this moment, whatever dates are chosen. */
export function nowFigures(summary: Pick<ReportSummary, "inProgressNow" | "pendingNow" | "stillDue">): Figure[] {
  return [
    { label: "In progress now", value: formatCount(summary.inProgressNow), hint: "Started and not finished yet, including those on hold." },
    { label: "Pending", value: formatCount(summary.pendingNow), hint: "Waiting for a technician, or assigned and due to start later." },
    {
      label: "Payments pending",
      value: formatRupees(summary.stillDue.amountPaise),
      detail: `for ${countOf(summary.stillDue.count, "service", "services")}`,
      hint: "Not paid yet, for services that aren't cancelled.",
    },
  ];
}
