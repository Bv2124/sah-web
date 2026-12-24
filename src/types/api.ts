// Types matching docs/API.md. Keep in step with the API contract (the apps never import code from each other).

export type Role = "ADMIN" | "COORDINATOR" | "TECHNICIAN" | "TRAINEE" | "CLIENT";

export type ServiceStatus = "UNASSIGNED" | "ASSIGNED" | "IN_PROGRESS" | "ON_HOLD" | "COMPLETED" | "CANCELLED";
export type ServiceType = "HOUSEHOLD" | "MEAL_PREP" | "GARDENING" | "ELDER_CARE" | "OTHER";
export type Priority = "LOW" | "MEDIUM" | "HIGH";
export type PaymentMode = "PAY_BEFORE" | "PAY_AFTER";
export type PaymentStatus = "PENDING" | "PAID" | "REFUND_PENDING" | "REFUNDED";
export type MyRole = "CLIENT" | "PRIMARY" | "CO_TECH" | "STAFF";

export interface User {
  id: string;
  name: string;
  email: string;
  phone: string;
  role: Role;
  regionId: string | null;
  region: { id: string; name: string } | null;
  /** Present (true) only while they are still on the temporary password staff gave them. */
  mustChangePassword?: boolean;
}

export interface AuthResult {
  accessToken: string;
  refreshToken: string;
  user: User;
}

/** The API's error body: `{ error: { code, message, fields? } }`; a few errors carry one extra value. */
export interface ApiErrorBody {
  error: {
    code: string;
    message: string;
    fields?: Record<string, string>;
    retryAfterSeconds?: number;
    reasons?: string[];
  };
}

// ─── Lists ───────────────────────────────────────────────────────────
export interface Page<T> {
  items: T[];
  nextCursor: string | null;
}

// ─── Meta (GET /api/meta) ────────────────────────────────────────────
export interface Option {
  value: string;
  label: string;
}

export interface Meta {
  roles: Option[];
  serviceTypes: Option[];
  priorities: Option[];
  paymentModes: Option[];
  serviceStatuses: Option[];
  paymentStatuses: Option[];
  payoutStatuses: Option[];
  paymentMethods: Option[];
  requestTypes: Option[];
  requestStatuses: Option[];
  /** The kinds of activity the log records, and the areas they belong to (W4). */
  auditActions: Option[];
  auditEntityTypes: Option[];
  cancelReasons: (Option & { noteRequired: boolean })[];
  checklistTemplate: { key: string; label: string }[];
  bookingWindow: {
    start: string;
    end: string;
    minDurationMinutes: number;
    standardMaxDurationMinutes: number;
    minLeadMinutes: number;
  };
  timezone: string;
  regions: { id: string; name: string }[];
}

// ─── Services (M2) ───────────────────────────────────────────────────
export interface ServiceListItem {
  id: string;
  code: string;
  type: ServiceType;
  status: ServiceStatus;
  startAt: string;
  endAt: string;
  overnight: boolean;
  isSample: boolean;
  priority: Priority;
  address: string;
  /** Null for technicians and trainees: only the client and staff see what the client pays (docs/SPEC.md §11). */
  amountPaise: number | null;
  paymentStatus: PaymentStatus | null;
  region: { id: string; name: string };
  client: { id: string; name: string };
  primary: { id: string; name: string } | null;
  myRole: MyRole | null;
}

export type ServiceListPage = Page<ServiceListItem>;

/** Everything a button can do on a service – the API lists the ones this person may do now in `allowedActions`. */
export type ServiceAction =
  | "assign"
  | "unassign"
  | "add-co-tech"
  | "change-times"
  | "start"
  | "pre-check"
  | "post-check"
  | "request-hold"
  | "approve-hold"
  | "decline-hold"
  | "resume"
  | "complete"
  | "cancel"
  | "request-cancel"
  | "request-co-tech"
  | "review"
  | "pay"
  | "chat"
  | "track";

export type RequestType = "HOLD" | "CANCEL" | "CO_TECH";
export type RequestStatus = "PENDING" | "APPROVED" | "DECLINED";
export type PaymentMethod = "RAZORPAY" | "CASH";
export type PayoutStatus = "PENDING" | "PAID";

export interface ChecklistItem {
  key: string;
  checked: boolean;
  note?: string;
}

export interface ServiceDetail {
  id: string;
  code: string;
  number: number;
  type: ServiceType;
  status: ServiceStatus;
  region: { id: string; name: string };
  address: string;
  lat: number;
  lng: number;
  priority: Priority;
  careNotes: string;
  paymentMode: PaymentMode;
  startAt: string;
  endAt: string;
  overnight: boolean;
  extensionApproved: boolean;
  isSample: boolean;
  /** Null for technicians and trainees (docs/SPEC.md §11). */
  amountPaise: number | null;
  createdAt: string;
  startedAt: string | null;
  completedAt: string | null;
  cancelledAt: string | null;
  cancelReason: string | null;
  cancelNote: string | null;
  /** While ON_HOLD: whether staff put it on hold (only staff take it off) and what it goes back to. */
  hold: { byStaff: boolean; fromStatus: "ASSIGNED" | "IN_PROGRESS" } | null;
  client: { id: string; name: string; phone: string };
  primary: { id: string; name: string; phone: string; assignedAt: string } | null;
  coTechs: { id: string; name: string; phone: string }[];
  checklists: {
    phase: "PRE" | "POST";
    items: ChecklistItem[];
    homeConditionNote: string | null;
    recordedAt: string;
    recordedByName: string;
  }[];
  payment: {
    status: PaymentStatus;
    amountPaise: number;
    method: PaymentMethod | null;
    paidAt: string | null;
    refundedAt: string | null;
    canMarkCash: boolean;
    canMarkRefunded: boolean;
    cancellationFeePaise?: number;
    refundAmountPaise?: number | null;
    refundReference?: string | null;
  } | null;
  review: { rating: number; comment: string | null; createdAt: string } | null;
  pendingRequests: {
    id: string;
    type: RequestType;
    reason: string | null;
    cancelReason: string | null;
    requestedById: string;
    createdAt: string;
  }[];
  locationWindow: { open: boolean; availableFrom: string };
  myRole: MyRole | null;
  allowedActions: ServiceAction[];
}

/** POST /api/services/quote – booking-rule problems come back in `errors` with `ok: false`. */
export interface QuoteResult {
  ok: boolean;
  startAt: string;
  endAt: string;
  durationMinutes: number;
  overnight: boolean;
  amountPaise: number | null;
  errors: { field: "startTime" | "endTime" | "overnight"; code: string; message: string }[];
}

/** GET /api/technicians/available – everyone who could take the time, and why the others can't. */
/** GET /technicians/available: not paged; `truncated` says the API cut the list (a search narrows it). Both fields may be absent. */
export interface AvailablePage {
  items: AvailablePerson[];
  nextCursor?: string | null;
  truncated?: boolean;
}

export interface AvailablePerson {
  id: string;
  name: string;
  role: Role;
  regionId: string | null;
  available: boolean;
  reason: string | null;
}

export interface RequestItem {
  id: string;
  type: RequestType;
  status: RequestStatus;
  reason: string | null;
  cancelReason: string | null;
  decisionNote: string | null;
  decidedAt: string | null;
  createdAt: string;
  requestedBy: { id: string; name: string };
  decidedBy: { id: string; name: string } | null;
  service: {
    id: string;
    code: string;
    type: ServiceType;
    status: ServiceStatus;
    startAt: string;
    endAt: string;
    client: { id: string; name: string };
  };
}

export interface DecideRequestResult {
  request: RequestItem;
  service: ServiceDetail;
}

export interface PaymentItem {
  id: string;
  amountPaise: number;
  status: PaymentStatus;
  method: PaymentMethod | null;
  paidAt: string | null;
  refundedAt: string | null;
  canPay: boolean;
  canMarkCash: boolean;
  canMarkRefunded: boolean;
  /** Paise kept as the cancellation fee (0 when none). Older answers may not have it. */
  cancellationFeePaise?: number;
  /** Paise that go back to the client after a cancellation; null when no refund is due. */
  refundAmountPaise?: number | null;
  /** The bank or UPI reference staff typed when marking the refund as sent (staff only). */
  refundReference?: string | null;
  service: {
    id: string;
    code: string;
    type: ServiceType;
    status: ServiceStatus;
    paymentMode: PaymentMode;
    startAt: string;
    endAt: string;
    client: { id: string; name: string };
  };
}

/** GET /api/payments/:serviceId/cancel-preview – what cancelling now would cost, from the same rule as the cancel itself. */
export interface CancelPreview {
  /** Paise charged (0 = free). */
  feePaise: number;
  /** Paise that go back of what was already paid (0 if nothing was paid). */
  refundPaise: number;
  amountPaise: number;
  /** Cancelling is free until this time; null once it has passed. */
  freeUntil: string | null;
  /** A plain sentence to show as it is. */
  message: string;
}

export interface PayoutItem {
  id: string;
  amountPaise: number;
  status: PayoutStatus;
  paidAt: string | null;
  createdAt: string;
  canMarkPaid: boolean;
  /** "Waiting for the client's payment" while the client's payment isn't in; otherwise null. */
  statusNote?: string | null;
  technician: { id: string; name: string };
  service: { id: string; code: string; type: ServiceType; status: ServiceStatus; startAt: string; endAt: string };
}

export interface ChatMessage {
  id: string;
  serviceId: string;
  senderId: string;
  senderName: string;
  senderRole: Role;
  body: string;
  clientMessageId: string | null;
  createdAt: string;
}

/** GET /api/services/:id/location – the technician's latest position. */
export interface LocationPoint {
  lat: number;
  lng: number;
  accuracy: number | null;
  updatedAt: string;
}

/** The `location:changed` push: the same point, with the service it belongs to. */
export type LocationChanged = LocationPoint & { serviceId: string };

/** The `request:updated` push: a request was raised or answered (fetch again to see it). */
export interface RequestUpdated {
  requestId: string;
  serviceId: string;
  type: RequestType;
  status: RequestStatus;
}

// ─── Sockets ─────────────────────────────────────────────────────────
export interface Notification {
  id: string;
  type: string;
  title: string;
  body: string;
  serviceId: string | null;
  readAt: string | null;
  createdAt: string;
}

// ─── People and training (W2) ─────────────────────────────────────────
/** A person in the people list and on their profile. Never carries a password. */
export interface UserItem {
  id: string;
  name: string;
  email: string;
  phone: string;
  role: Role;
  regionId: string | null;
  region: { id: string; name: string } | null;
  isActive: boolean;
  promotedAt: string | null;
  createdAt: string;
}

/** What onboarding returns: the new account and its temporary password, which is shown once and never again. */
export interface CreatedUser {
  user: UserItem;
  temporaryPassword: string;
}

export interface TrainingModule {
  id: string;
  title: string;
  description: string;
  durationMinutes: number;
  isActive: boolean;
  assignmentCount: number;
}

export type TrainingStatus = "SCHEDULED" | "COMPLETED";

export interface TrainingItem {
  id: string;
  moduleId: string;
  title: string;
  description: string;
  durationMinutes: number;
  scheduledFor: string;
  status: TrainingStatus;
  completedAt: string | null;
}

export interface PromotionStatus {
  eligible: boolean;
  trainingsCompleted: number;
  trainingsTotal: number;
  coTechCompleted: number;
  coTechNeeded: number;
  /** Plain text for what is still missing – one sentence in all, empty once eligible. */
  reasons: string[];
  /** `trainingsTotal` counts the training modules switched on now. The next three are additive (older answers lack them). */
  modulesRemaining?: { id: string; title: string }[];
  coTechRemaining?: number;
  /** The least minutes a co-technician visit must last to count. */
  coTechMinMinutes?: number;
}

// ─── Dashboard, reports and the activity log (W4) ────────────────────
/** Whole days in the API's time zone, both included ("YYYY-MM-DD"). */
export interface ReportRange {
  from: string;
  to: string;
  timeZone: string;
}

export interface Money {
  count: number;
  amountPaise: number;
}

export interface DayFigures {
  date: string;
  scheduled: number;
  completed: number;
  cancelled: number;
  receivedPaise: number;
  /** Still to be paid for the services that start that day. */
  duePaise: number;
}

export interface ServiceRef {
  id: string;
  code: string;
  status: ServiceStatus;
  startAt: string;
}

/** GET /api/reports/summary – docs/SPEC.md §12. The "now" figures ignore the range. */
export interface ReportSummary {
  range: ReportRange;
  generatedAt: string;
  scheduled: number;
  completed: number;
  cancelled: number;
  received: Money;
  inProgressNow: number;
  pendingNow: number;
  stillDue: Money;
  /** Refunds marked as sent in the range. Absent in older answers. */
  refundedPaise?: number;
  /** Money that came in in the range, whatever happened to it later. */
  grossReceivedPaise?: number;
  /** grossReceivedPaise − refundedPaise (cancellation fees kept included). */
  netReceivedPaise?: number;
  days: DayFigures[];
}

export interface TechnicianReport {
  technician: { id: string; name: string; isActive: boolean; region: { id: string; name: string } | null };
  assigned: number;
  completed: number;
  started: number;
  onTime: number;
  /** onTime / started (0–1); null when nothing was started. */
  onTimeRate: number | null;
  ratingCount: number;
  averageRating: number | null;
  /** The service they are on now; null = free. */
  busyWith: ServiceRef | null;
  next: ServiceRef | null;
}

export interface TechnicianReportList {
  /** True when the API cut the list at its cap (a search narrows it). Absent on older API versions. */
  truncated?: boolean;
  range: ReportRange;
  generatedAt: string;
  /** How late a start still counts as on time (docs/SPEC.md §12). */
  onTimeGraceMinutes: number;
  items: TechnicianReport[];
}

/** One line of GET /api/audit – the raw details stay in the API; the sentence is ready to show. */
export interface AuditItem {
  id: string;
  createdAt: string;
  action: string;
  entityType: string;
  entityId: string;
  actor: { id: string; name: string; role: Role } | null;
  description: string;
  service: { id: string; code: string } | null;
  person: { id: string; name: string } | null;
}

// ─── Downloads (GET /api/reports/export) ─────────────────────────────
/** The lists a staff member can download (`type`). The payments page offers two: payments and payouts. */
export type ExportListType = "services" | "payments" | "payouts" | "people" | "training" | "requests" | "activity" | "regions";

/** The files the API makes (`format`). "json" is the table the portal draws its image from. */
export type ExportFormat = "csv" | "xlsx" | "pdf" | "docx" | "json";

/** What a column holds, so the image can line numbers up on the right and keep codes on one line. */
export type ExportColumnKind = "text" | "code" | "datetime" | "date" | "money" | "count" | "boolean";

/** GET /api/reports/export?format=json&purpose=image – a list's first rows, already in words, for the share image. */
export interface ExportTable {
  /** What the list is, in words: "Services", "Clients". */
  title: string;
  /** The download's name without its extension. */
  fileName: string;
  /** The filters in use, in words; empty when the whole list is shown. */
  filters: { label: string; value: string }[];
  /** The columns a document shows; `width` is each one's share of the page. */
  columns: { key: string; label: string; kind: ExportColumnKind; width: number }[];
  /** At most `limit` rows, each cell exactly as the PDF shows it. */
  rows: string[][];
  /** How many rows match the filters – more than `rows` holds when the table is cut. */
  total: number;
  generatedAt: string;
  /** The name of the staff member who asked for it. */
  generatedBy: string;
  timeZone: string;
}

// ─── Several services at once (POST /api/services/bulk/check and /bulk) ──

export type BulkTimes =
  | { mode: "date"; serviceDate: string }
  | { mode: "shift"; minutes: number }
  | { mode: "set"; serviceDate: string; startTime: string; endTime: string; overnight: boolean };

export type BulkChange =
  | { action: "change-times"; serviceIds: string[]; times: BulkTimes; extensionApproved?: boolean }
  | { action: "assign"; serviceIds: string[]; userId: string }
  | { action: "unassign" | "hold" | "release-hold"; serviceIds: string[] }
  | { action: "cancel"; serviceIds: string[]; cancelReason: string; cancelNote?: string };

export interface BulkResultItem {
  id: string;
  code: string | null;
  status: ServiceStatus | null;
  ok: boolean;
  error?: { code: string; message: string };
}

export interface BulkResult {
  items: BulkResultItem[];
  okCount: number;
  failedCount: number;
}

// ─── Scheduling (docs/API.md "Scheduling: settings, holidays and availability") ───

export interface SchedulingSettings {
  /** Least minutes between one service ending and the next starting, for the same person. */
  minGapMinutes: number;
  /** Least minutes of rest after an overnight service. */
  overnightCooldownMinutes: number;
  /** The built-in numbers, for "put back the standard ones". */
  defaults: { minGapMinutes: number; overnightCooldownMinutes: number };
}

// ─── Pricing (docs/API.md "Pricing settings") ───

export interface PricingSettings {
  /** Paise per hour, by kind of service (HOUSEHOLD, MEAL_PREP, GARDENING, ELDER_CARE, OTHER). */
  hourlyRatePaise: Record<string, number>;
  /** Basis points: 15000 = 1.5×. */
  overnightMultiplierBp: number;
  /** Basis points: 7000 = 70%. */
  techShareBp: number;
  /** True until an administrator saves: the built-in placeholder numbers are in use. */
  placeholder: boolean;
  updatedAt: string | null;
  /** The built-in numbers, for "Reset to defaults". */
  defaults: { hourlyRatePaise: Record<string, number>; overnightMultiplierBp: number; techShareBp: number };
  limits: {
    ratePaise: { min: number; max: number };
    overnightMultiplierBp: { min: number; max: number };
    techShareBp: { min: number; max: number };
  };
}

export interface Holiday {
  id: string;
  /** "YYYY-MM-DD", India time. */
  date: string;
  name: string;
}

export interface HolidayAdded extends Holiday {
  /** Services already booked on that day that staff may want to move. */
  servicesOnThatDay: number;
}

// ─── Regions (W5) ───────────────────────────────────────────────────
/** A region in the Settings list (GET /api/regions). Booking forms and filters use `Meta.regions` (switched-on ones only). */
export interface RegionItem {
  id: string;
  name: string;
  isActive: boolean;
  /** People whose region it is – any role, switched on or off. */
  peopleCount: number;
  /** Its services that are not completed or cancelled. */
  openServiceCount: number;
  createdAt: string;
  updatedAt: string;
}

// ─── A person's availability (GET /api/availability/people/:id, docs/API.md "Scheduling…") ───

/** One day of the usual week. weekday: 0 = Sunday … 6 = Saturday. endTime can be "24:00" (midnight at the end of the day). */
export interface AvailabilityDay {
  weekday: number;
  isOff: boolean;
  startTime: string;
  endTime: string;
}

export interface TimeOffItem {
  id: string;
  startAt: string;
  endAt: string;
  note: string | null;
}

export interface Availability {
  /** False until a week is saved: then the person can be given work at any time. */
  weeklySet: boolean;
  weekly: AvailabilityDay[];
  timeOff: TimeOffItem[];
}
