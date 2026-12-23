import { z } from "zod";

// What the services forms (and the server actions behind them) accept. The API runs the booking rules and gives the
// specific messages ("Visits can be up to 4 hours…"); these keep obviously wrong input from leaving the browser and
// make sure a server action never passes unchecked data on. Codes (types, priorities…) are checked by the API against
// its own lists, so a new value added there needs no change here.

export const idSchema = z.string().min(1).max(64);
/** A paging cursor from the API (opaque; may be longer than an id). */
export const cursorSchema = z.string().min(1).max(500);

const code = (message: string) => z.string(message).trim().min(1, message).max(40);
const serviceDate = z.string("Choose a date.").regex(/^\d{4}-\d{2}-\d{2}$/, "Choose a date.");
const time = (message: string) => z.string(message).regex(/^([01]\d|2[0-3]):[0-5]\d$/, message);

/** The four fields every change of time sends (booking, price check, "Change times"). */
export const timesFields = {
  serviceDate,
  startTime: time("Enter a start time like 09:30."),
  endTime: time("Enter an end time like 11:30."),
  overnight: z.boolean(),
};

/** Latitude / longitude typed into a box or set by clicking the map. Empty means "not chosen yet". */
const coordinate = (min: number, max: number) =>
  z.preprocess(
    (value) => (typeof value === "string" ? (value.trim() === "" ? undefined : Number(value)) : value),
    z.number("Choose the place on the map.").min(min, "Choose the place on the map.").max(max, "Choose the place on the map."),
  );

/** "New service" – the ten booking inputs, the client, and the staff-only switches. */
export const serviceFormSchema = z.object({
  clientId: z.string("Choose the client.").min(1, "Choose the client.").max(64),
  type: code("Choose the kind of service."),
  regionId: z.string("Choose a region.").min(1, "Choose a region.").max(64),
  address: z.string().trim().min(5, "Enter the address (at least 5 characters).").max(300, "Use 300 characters or fewer."),
  lat: coordinate(-90, 90),
  lng: coordinate(-180, 180),
  priority: code("Choose a priority."),
  careNotes: z.string().trim().min(1, "Add a few care notes.").max(1000, "Use 1000 characters or fewer."),
  paymentMode: code("Choose when the client pays."),
  ...timesFields,
  isSample: z.boolean(),
  extensionApproved: z.boolean(),
});
export type ServiceFormInput = z.input<typeof serviceFormSchema>;
export type ServiceFormValues = z.output<typeof serviceFormSchema>;

/** "Check price" needs only the kind of service and the times. */
export const quoteSchema = z.object({ type: code("Choose the kind of service."), ...timesFields, extensionApproved: z.boolean() });
export type QuoteValues = z.infer<typeof quoteSchema>;

/** "Change times". */
export const changeTimesSchema = z.object({ ...timesFields, extensionApproved: z.boolean() });
export type ChangeTimesValues = z.infer<typeof changeTimesSchema>;

/** "Cancel service": a reason from GET /api/meta, and a note when the reason needs one (the API checks that again). */
export const cancelSchema = z.object({
  cancelReason: code("Choose a reason."),
  cancelNote: z.string().trim().max(500, "Use 500 characters or fewer.").optional(),
  /** Staff only: also charge the cancellation fee. Sent to the API only when true. */
  applyFee: z.boolean().optional(),
});
export type CancelValues = z.infer<typeof cancelSchema>;

/** What cancelling would cost: the reason (optional – leave it out for an ordinary one) and whether staff charge the fee. */
export const cancelPreviewSchema = z.object({
  reason: code("Choose a reason.").optional(),
  applyFee: z.boolean().optional(),
});
export type CancelPreviewInput = z.infer<typeof cancelPreviewSchema>;

/** Who is free for a time (GET /api/technicians/available). */
export const availableSchema = z.object({
  startAt: z.iso.datetime({ offset: true }),
  endAt: z.iso.datetime({ offset: true }),
  regionId: z.string().min(1).max(64).optional(),
  role: z.enum(["TECHNICIAN", "TRAINEE"]),
  /** Part of a name, to narrow a long list (the API cuts it at its cap). */
  q: z.string().trim().max(80).optional(),
});
export type AvailableInput = z.infer<typeof availableSchema>;

export const clientSearchSchema = z.string().trim().max(80);
/** The same words for finding a technician or trainee. */
export const personSearchSchema = clientSearchSchema;

/** A bulk change as the server actions accept it (the API checks it again, with its own messages). */
const bulkIds = z.array(idSchema).min(1, "Choose at least one service.").max(100, "Choose 100 services or fewer at a time.");
export const bulkChangeSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("change-times"),
    serviceIds: bulkIds,
    times: z.discriminatedUnion("mode", [
      z.object({ mode: z.literal("date"), serviceDate }),
      z.object({ mode: z.literal("shift"), minutes: z.number().int().min(-10080).max(10080) }),
      z.object({ mode: z.literal("set"), ...timesFields }),
    ]),
    extensionApproved: z.boolean().optional(),
  }),
  z.object({ action: z.literal("assign"), serviceIds: bulkIds, userId: idSchema }),
  z.object({ action: z.enum(["unassign", "hold", "release-hold"]), serviceIds: bulkIds }),
  z.object({
    action: z.literal("cancel"),
    serviceIds: bulkIds,
    cancelReason: code("Choose a reason."),
    cancelNote: z.string().trim().max(500, "Use 500 characters or fewer.").optional(),
  }),
]);
