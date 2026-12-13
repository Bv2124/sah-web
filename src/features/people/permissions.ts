import type { Role } from "@/types/api";

// What the portal *shows* a signed-in person on someone's profile. The API is the authority and refuses anything
// else (rules/users.ts there) – this only keeps the screen from offering buttons that would be refused.

interface Viewer {
  id: string;
  role: Role;
}
interface Target {
  id: string;
  role: Role;
}

/** Coordinators look after trainees, technicians and clients – other coordinators and administrators are for administrators. */
export function canEditPerson(viewer: Viewer, target: Target): boolean {
  if (viewer.role === "ADMIN") return true;
  if (viewer.id === target.id) return true;
  return target.role !== "ADMIN" && target.role !== "COORDINATOR";
}

/** Only an administrator changes a role, never their own, and never an administrator's. */
export function canChangeRole(viewer: Viewer, target: Target): boolean {
  return viewer.role === "ADMIN" && viewer.id !== target.id && target.role !== "ADMIN";
}

/** Nobody switches off their own account. */
export function canSwitchOff(viewer: Viewer, target: Target): boolean {
  return canEditPerson(viewer, target) && viewer.id !== target.id;
}
