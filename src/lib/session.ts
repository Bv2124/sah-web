import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import type { User } from "@/types/api";
import { accessToken, currentPath } from "./api";
import { callApi } from "./api-core";
import { isApiError } from "./api-error";
import { loginUrl } from "./auth/urls";
import { MEMBER_HOME, homePathFor, isAdmin, isStaff } from "./roles";

/**
 * The signed-in person, or null. Asked of the API (never read from the cookie), so a deactivated account or a changed
 * role takes effect on the next page load. Cached for the length of one request, so layouts and pages can all ask.
 * Only "not signed in" gives null; if the API is down the error is thrown so the person sees an error, not a sign-in page.
 */
export const getCurrentUser = cache(async (): Promise<User | null> => {
  const token = await accessToken();
  if (!token) return null;
  try {
    const { user } = await callApi<{ user: User }>("/auth/me", { token });
    return user;
  } catch (error) {
    if (isApiError(error) && error.status === 401) return null;
    throw error;
  }
});

/** Every protected page starts here: the person, or a trip to the sign-in page that returns to this page afterwards. */
export async function requireUser(): Promise<User> {
  const user = await getCurrentUser();
  if (!user) redirect(loginUrl({ next: await currentPath() }));
  // Still on the temporary password: the API answers nothing else until they choose their own.
  if (user.mustChangePassword) redirect("/change-password");
  return user;
}

/** Admins and coordinators. Everyone else is sent to their own page (the API refuses them anyway). */
export async function requireStaff(): Promise<User> {
  const user = await requireUser();
  if (!isStaff(user.role)) redirect(MEMBER_HOME);
  return user;
}

/** Administrators only (settings, regions). */
export async function requireAdmin(): Promise<User> {
  const user = await requireUser();
  if (!isAdmin(user.role)) redirect(homePathFor(user.role));
  return user;
}
