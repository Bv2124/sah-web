import type { Meta } from "@/types/api";

/** GET /api/meta with just the lists the download tests need: the pages keep only the codes these list. */
export const META: Meta = {
  roles: [],
  serviceTypes: [],
  priorities: [],
  paymentModes: [],
  serviceStatuses: [],
  paymentStatuses: [
    { value: "PENDING", label: "Pending" },
    { value: "PAID", label: "Paid" },
  ],
  payoutStatuses: [
    { value: "PENDING", label: "Pending" },
    { value: "PAID", label: "Paid" },
  ],
  paymentMethods: [
    { value: "CASH", label: "Cash" },
    { value: "RAZORPAY", label: "Online" },
  ],
  requestTypes: [
    { value: "HOLD", label: "Pause" },
    { value: "CANCEL", label: "Cancel" },
  ],
  requestStatuses: [],
  auditActions: [{ value: "auth.login", label: "Signed in" }],
  auditEntityTypes: [{ value: "Service", label: "Service" }],
  cancelReasons: [],
  checklistTemplate: [],
  bookingWindow: { start: "06:00", end: "22:00", minDurationMinutes: 30, standardMaxDurationMinutes: 240, minLeadMinutes: 0 },
  timezone: "Asia/Kolkata",
  regions: [],
};
