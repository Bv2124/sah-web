"use server";

import { apiDelete, apiGet, apiPatch, apiPost } from "@/lib/api";
import type { ActionResult } from "@/lib/action";
import { invalidInput, runAction } from "@/lib/actions";
import { requireStaff } from "@/lib/session";
import type { AvailablePerson, BulkResult, Page, QuoteResult, ServiceDetail, UserItem } from "@/types/api";
import {
  availableSchema,
  bulkChangeSchema,
  cancelSchema,
  changeTimesSchema,
  clientSearchSchema,
  idSchema,
  quoteSchema,
  serviceFormSchema,
} from "./schemas";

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

/** Books a service for a client. Returns the new service (the form then opens its page). */
export async function createServiceAction(input: unknown): Promise<ActionResult<{ id: string; code: string }>> {
  await requireStaff();
  const parsed = serviceFormSchema.safeParse(input);
  if (!parsed.success) return invalidInput(parsed.error);
  return runAction(async () => {
    const created = await apiPost<ServiceDetail>("/services", parsed.data);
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

/** Everyone who could take a time, with the reason the busy ones can't (people from the region first). */
export async function availablePeopleAction(input: unknown): Promise<ActionResult<AvailablePerson[]>> {
  await requireStaff();
  const parsed = availableSchema.safeParse(input);
  if (!parsed.success) return invalidInput(parsed.error);
  return runAction(async () => (await apiGet<Page<AvailablePerson>>("/technicians/available", parsed.data)).items);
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
  const { cancelReason, cancelNote } = reason.data;
  return runAction(() => apiPost<ServiceDetail>(path(id.data, "/cancel"), { cancelReason, ...(cancelNote ? { cancelNote } : {}) }));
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

/** Active technicians, for "Assign a technician" on several services (each one's own time is checked by the API). */
export async function activeTechniciansAction(): Promise<ActionResult<{ id: string; name: string }[]>> {
  await requireStaff();
  return runAction(async () => {
    const page = await apiGet<Page<UserItem>>("/users", { role: "TECHNICIAN", isActive: true, limit: 100 });
    return page.items.map(({ id, name }) => ({ id, name }));
  });
}
