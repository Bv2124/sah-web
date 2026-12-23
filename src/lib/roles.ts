import type { Role } from "@/types/api";

/** Staff = ADMIN or COORDINATOR (docs/SPEC.md). They get the full portal; everyone else only sees their own services. */
export const isStaff = (role: Role): boolean => role === "ADMIN" || role === "COORDINATOR";

export const isAdmin = (role: Role): boolean => role === "ADMIN";

/** Plain-language role names for people (never the raw code). */
const ROLE_LABELS: Record<Role, string> = {
  ADMIN: "Administrator",
  COORDINATOR: "Coordinator",
  TECHNICIAN: "Technician",
  TRAINEE: "Trainee",
  CLIENT: "Client",
};

export const roleLabel = (role: Role): string => ROLE_LABELS[role];

export const STAFF_HOME = "/dashboard";
export const MEMBER_HOME = "/my";

/** The page a person lands on after signing in. */
export const homePathFor = (role: Role): string => (isStaff(role) ? STAFF_HOME : MEMBER_HOME);

export interface NavItem {
  href: string;
  label: string;
  /** Name of a lucide icon, resolved in the layout so this file stays free of React. */
  icon: "dashboard" | "services" | "people" | "training" | "requests" | "payments" | "activity" | "settings" | "my";
  /** Only these roles see the entry. */
  roles: readonly Role[];
}

const STAFF: readonly Role[] = ["ADMIN", "COORDINATOR"];

/** Every portal page, in menu order. Add a module here and it appears in the menu for the right roles. */
export const NAV_ITEMS: readonly NavItem[] = [
  { href: "/dashboard", label: "Dashboard", icon: "dashboard", roles: STAFF },
  { href: "/services", label: "Services", icon: "services", roles: STAFF },
  { href: "/people", label: "People", icon: "people", roles: STAFF },
  { href: "/training", label: "Training", icon: "training", roles: STAFF },
  { href: "/requests", label: "Requests", icon: "requests", roles: STAFF },
  { href: "/payments", label: "Payments", icon: "payments", roles: STAFF },
  { href: "/activity", label: "Activity", icon: "activity", roles: STAFF },
  // Coordinators open Settings too, but only to read the prices (features/settings/query.ts).
  { href: "/settings", label: "Settings", icon: "settings", roles: STAFF },
  { href: "/my", label: "My services", icon: "my", roles: ["TECHNICIAN", "TRAINEE", "CLIENT"] },
];

export const navFor = (role: Role): NavItem[] => NAV_ITEMS.filter((item) => item.roles.includes(role));
