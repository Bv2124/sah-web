import { formatDateTimeLong, formatRupees } from "@/lib/format";
import type { CancelPreview } from "@/types/api";

/**
 * The cancel dialog's preview in words. What is charged and refunded is the API's answer (cancel-preview uses the same
 * rule as the cancel itself, including the three reasons that never carry a fee) – nothing is worked out here.
 */
export interface PreviewLines {
  /** The API's sentence, shown as it is. */
  message: string;
  /** "Cancellation fee: ₹250.00" or "No cancellation fee." */
  fee: string;
  /** "₹750.00 will be refunded to the client." – null when nothing goes back. */
  refund: string | null;
  /** "Free to cancel until Tue 9 Dec 2026, 14:00." – null once that time has passed. */
  freeUntil: string | null;
}

export function previewLines(preview: CancelPreview): PreviewLines {
  return {
    message: preview.message,
    fee: preview.feePaise > 0 ? `Cancellation fee: ${formatRupees(preview.feePaise)}` : "No cancellation fee.",
    refund: preview.refundPaise > 0 ? `${formatRupees(preview.refundPaise)} will be refunded to the client.` : null,
    freeUntil: preview.freeUntil ? `Free to cancel until ${formatDateTimeLong(preview.freeUntil)}.` : null,
  };
}
