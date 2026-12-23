"use server";

import { apiDelete, apiGet, apiPatch, apiPost } from "@/lib/api";
import type { ActionResult } from "@/lib/action";
import { invalidInput, runAction } from "@/lib/actions";
import { requireStaff } from "@/lib/session";
import { isCapped, nameMatches } from "@/lib/paging";
import type { AvailablePage, AvailablePerson, BulkResult, CancelPreview, ChatMessage, Page, QuoteResult, ServiceDetail, UserItem } from "@/types/api";
import {
  availableSchema,
  bulkChangeSchema,
  cancelPreviewSchema,
  cancelSchema,
  changeTimesSchema,
  clientSearchSchema,
  cursorSchema,
  idSchema,
  personSearchSchema,
  quoteSchema,
  serviceFormSchema,
} from "./schemas";
import { bookingBody } from "./idempotency";
import { PEOPLE_LIST_LIMIT, TYPEAHEAD_LIMIT, type PeopleResult, type PersonOption } from "./people";

// Server actions are public doors: each one checks who is asking and checks its input before calling the API, and the
// API still decides what that person may do (and answers in words when it says no). Call them with useAction().
// (A "use server" file may only export async functions – shared values live in schemas.ts.)

const path = (serviceId: string, rest = "") => `/services/${encodeURIComponent(serviceId)}${rest}`;

/** The price for a kind of service and times – or, inside `errors`, why those times can't be booked. Saves nothing. */
export async function quoteServiceAction(input: unknown): Promise<ActionResult<QuoteResult>> {
  await requireStaff();
  const parsed = quoteSchema.safeParse(input);
  if (!parsed.success) return invalidInput(parsed.error);
  return runAction(() => apiPost<QuoteResult>("/services/quote", parsed.data));
}

/**
 * Books a service for a client. Returns the new service (the form then opens its page). `clientActionId` is the form's
 * once-per-booking key, sent as `clientActionId` so a repeat gets the same booking back (idempotency.ts).
 */
export async function createServiceAction(input: unknown, clientActionId?: unknown): Promise<ActionResult<{ id: string; code: string }>> {
  await requireStaff();
  const parsed = serviceFormSchema.safeParse(input);
  if (!parsed.success) return invalidInput(parsed.error);
  return runAction(async () => {
    const created = await apiPost<ServiceDetail>("/services", bookingBody(parsed.data, clientActionId));
    return { id: created.id, code: created.code };
  });
}

/** Active clients whose name, email or phone matches – for the client picker. At most 8. */
export async function searchClientsAction(text: unknown): Promise<ActionResult<Pick<UserItem, "id" | "name" | "email" | "phone">[]>> {
  await requireStaff();
  const q = clientSearchSchema.safeParse(text);
  if (!q.success) return invalidInput(q.error);
  return runAction(async () => {
    const page = await apiGet<Page<UserItem>>("/users", { role: "CLIENT", isActive: true, q: q.data || undefined, limit: 8 });
    return page.items.map(({ id, name, email, phone }) => ({ id, name, email, phone }));
  });
}

/**
 * Who could take a time, with the reason the busy ones can't (people from the region first). With `q` only people whose
 * name matches. The API caps a long list: `truncated` says so, and the picker then asks the person to search.
 * Both the old answer (no `truncated`, no `q`) and the new one are understood.
 */
export async function availablePeopleAction(input: unknown): Promise<ActionResult<PeopleResult<AvailablePerson>>> {
  await requireStaff();
  const parsed = availableSchema.safeParse(input);
  if (!parsed.success) return invalidInput(parsed.error);
  const { q, ...slot } = parsed.data;
  return runAction(async () => {
    const page = await apiGet<AvailablePage>("/technicians/available", { ...slot, ...(q ? { q } : {}) });
    // An API that doesn't know `q` yet sends everyone: keep only the matches, so the list is what was asked for.
    const people = q ? page.items.filter((person) => nameMatches(person.name, q)) : page.items;
    return { people, truncated: isCapped(page) };
  });
}

/** Technicians and trainees whose name matches – for the services filter. At most 8 of each; `truncated` when there are more. */
export async function searchPeopleAction(text: unknown): Promise<ActionResult<PeopleResult<PersonOption>>> {
  await requireStaff();
  const q = personSearchSchema.safeParse(text);
  if (!q.success) return invalidInput(q.error);
  return runAction(async () => {
    const ask = (role: PersonOption["role"]) =>
      apiGet<Page<UserItem>>("/users", { role, q: q.data || undefined, limit: TYPEAHEAD_LIMIT });
    const [technicians, trainees] = await Promise.all([ask("TECHNICIAN"), ask("TRAINEE")]);
    const people = [...technicians.items, ...trainees.items].map(({ id, name, role, isActive }) => ({
      id,
      name,
      role: role as PersonOption["role"],
      isActive,
    }));
    return { people, truncated: isCapped(technicians) || isCapped(trainees) };
  });
}

/** Assigns (or changes) the technician who leads the service. */
export async function assignAction(serviceId: unknown, userId: unknown): Promise<ActionResult<ServiceDetail>> {
  await requireStaff();
  const id = idSchema.safeParse(serviceId);
  const person = idSchema.safeParse(userId);
  if (!id.success) return invalidInput(id.error);
  if (!person.success) return invalidInput(person.error);
  return runAction(() => apiPost<ServiceDetail>(path(id.data, "/assign"), { userId: person.data }));
}

/** Takes the technician off the service (it goes back to "needs a technician"). */
export async function unassignAction(serviceId: unknown): Promise<ActionResult<ServiceDetail>> {
  await requireStaff();
  const id = idSchema.safeParse(serviceId);
  if (!id.success) return invalidInput(id.error);
  return runAction(() => apiPost<ServiceDetail>(path(id.data, "/unassign"), {}));
}

export async function addCoTechAction(serviceId: unknown, userId: unknown): Promise<ActionResult<ServiceDetail>> {
  await requireStaff();
  const id = idSchema.safeParse(serviceId);
  const person = idSchema.safeParse(userId);
  if (!id.success) return invalidInput(id.error);
  if (!person.success) return invalidInput(person.error);
  return runAction(() => apiPost<ServiceDetail>(path(id.data, "/co-techs"), { userId: person.data }));
}

export async function removeCoTechAction(serviceId: unknown, userId: unknown): Promise<ActionResult<ServiceDetail>> {
  await requireStaff();
  const id = idSchema.safeParse(serviceId);
  const person = idSchema.safeParse(userId);
  if (!id.success) return invalidInput(id.error);
  if (!person.success) return invalidInput(person.error);
  return runAction(() => apiDelete<ServiceDetail>(path(id.data, `/co-techs/${encodeURIComponent(person.data)}`)));
}

/** New times – how staff approve a longer visit, move a visit, or stretch one that is running. */
export async function changeTimesAction(serviceId: unknown, input: unknown): Promise<ActionResult<ServiceDetail>> {
  await requireStaff();
  const id = idSchema.safeParse(serviceId);
  const times = changeTimesSchema.safeParse(input);
  if (!id.success) return invalidInput(id.error);
  if (!times.success) return invalidInput(times.error);
  return runAction(() => apiPatch<ServiceDetail>(path(id.data, "/times"), times.data));
}

export async function cancelServiceAction(serviceId: unknown, input: unknown): Promise<ActionResult<ServiceDetail>> {
  await requireStaff();
  const id = idSchema.safeParse(serviceId);
  const reason = cancelSchema.safeParse(input);
  if (!id.success) return invalidInput(id.error);
  if (!reason.success) return invalidInput(reason.error);
  const { cancelReason, cancelNote, applyFee } = reason.data;
  // `applyFee` goes only when staff chose to charge the fee; leaving it out is the API's default (no fee for a staff cancel).
  return runAction(() =>
    apiPost<ServiceDetail>(path(id.data, "/cancel"), { cancelReason, ...(cancelNote ? { cancelNote } : {}), ...(applyFee === true ? { applyFee: true } : {}) }),
  );
}

/**
 * What cancelling this service now would cost and refund, in the API's own words (it uses the cancel's own rule, so the
 * portal never works the fee out itself). Saves nothing. `applyFee` is what charging the fee would cost.
 */
export async function cancelPreviewAction(serviceId: unknown, input: unknown): Promise<ActionResult<CancelPreview>> {
  await requireStaff();
  const id = idSchema.safeParse(serviceId);
  const parsed = cancelPreviewSchema.safeParse(input ?? {});
  if (!id.success) return invalidInput(id.error);
  if (!parsed.success) return invalidInput(parsed.error);
  const { reason, applyFee } = parsed.data;
  return runAction(() =>
    apiGet<CancelPreview>(`/payments/${encodeURIComponent(id.data)}/cancel-preview`, { ...(reason ? { reason } : {}), ...(applyFee === true ? { applyFee: true } : {}) }),
  );
}

/** Staff put an assigned or in-progress service on hold (only staff can take it off again). */
export async function holdServiceAction(serviceId: unknown): Promise<ActionResult<ServiceDetail>> {
  await requireStaff();
  const id = idSchema.safeParse(serviceId);
  if (!id.success) return invalidInput(id.error);
  return runAction(() => apiPost<ServiceDetail>(path(id.data, "/hold"), {}));
}

/** Takes a hold off: the service goes back to Assigned or In progress, whichever it was. */
export async function releaseHoldAction(serviceId: unknown): Promise<ActionResult<ServiceDetail>> {
  await requireStaff();
  const id = idSchema.safeParse(serviceId);
  if (!id.success) return invalidInput(id.error);
  return runAction(() => apiPost<ServiceDetail>(path(id.data, "/release-hold"), {}));
}

/** Which of the chosen services can take a change, and why not for the others. Saves nothing. */
export async function checkBulkAction(input: unknown): Promise<ActionResult<BulkResult>> {
  await requireStaff();
  const parsed = bulkChangeSchema.safeParse(input);
  if (!parsed.success) return invalidInput(parsed.error);
  return runAction(() => apiPost<BulkResult>("/services/bulk/check", parsed.data));
}

/** Makes the change on each chosen service that can take it; the answer says which ones changed. */
export async function applyBulkAction(input: unknown): Promise<ActionResult<BulkResult>> {
  await requireStaff();
  const parsed = bulkChangeSchema.safeParse(input);
  if (!parsed.success) return invalidInput(parsed.error);
  return runAction(() => apiPost<BulkResult>("/services/bulk", parsed.data));
}

/**
 * Active technicians, for "Assign a technician" on several services (each one's own time is checked by the API).
 * The first 100 A–Z, or the first 100 whose name matches `text`; `truncated` tells the dialog to ask for a search.
 */
export async function activeTechniciansAction(text?: unknown): Promise<ActionResult<PeopleResult<{ id: string; name: string }>>> {
  await requireStaff();
  const q = personSearchSchema.safeParse(text ?? "");
  if (!q.success) return invalidInput(q.error);
  return runAction(async () => {
    const page = await apiGet<Page<UserItem>>("/users", {
      role: "TECHNICIAN",
      isActive: true,
      q: q.data || undefined,
      limit: PEOPLE_LIST_LIMIT,
    });
    return { people: page.items.map(({ id, name }) => ({ id, name })), truncated: isCapped(page) };
  });
}

/** A page of a service's chat, older than `cursor` (the newest page is read by the service page itself). Read-only. */
export async function olderMessagesAction(serviceId: unknown, cursor: unknown): Promise<ActionResult<Page<ChatMessage>>> {
  await requireStaff();
  const id = idSchema.safeParse(serviceId);
  const before = cursorSchema.safeParse(cursor);
  if (!id.success) return invalidInput(id.error);
  if (!before.success) return invalidInput(before.error);
  return runAction(() => apiGet<Page<ChatMessage>>(path(id.data, "/messages"), { cursor: before.data, limit: 50 }));
}
