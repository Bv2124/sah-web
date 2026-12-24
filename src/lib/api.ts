import "server-only";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { callApi, openApiDownload, type CallOptions, type QueryValue } from "./api-core";
import { isApiError } from "./api-error";
import { ACCESS_COOKIE, PATH_HEADER } from "./auth/constants";
import { loginUrl } from "./auth/urls";
import { portalHeaders } from "./portal-headers";

/** The signed-in person's access token, or undefined when there is none. */
export async function accessToken(): Promise<string | undefined> {
  return (await cookies()).get(ACCESS_COOKIE)?.value;
}

/** Where to come back to after signing in again: the page being rendered. */
export async function currentPath(): Promise<string | null> {
  return (await headers()).get(PATH_HEADER);
}

export type ApiFetchOptions = Omit<CallOptions, "token"> & {
  /**
   * What to do when the API says the person is no longer signed in.
   * "redirect" (default) sends them to the sign-in page and returns to this page afterwards; "throw" lets the caller decide.
   */
  onUnauthenticated?: "redirect" | "throw";
};

/**
 * Calls the API as the signed-in person. Use it from server components, server actions and route handlers – the token
 * is read from the httpOnly cookie here and never reaches the browser. Throws ApiError for anything the API refuses.
 */
export async function apiFetch<T>(path: string, options: ApiFetchOptions = {}): Promise<T> {
  const { onUnauthenticated = "redirect", ...call } = options;
  try {
    const visitor = portalHeaders((await headers()).get("x-forwarded-for"));
    return await callApi<T>(path, { ...call, headers: { ...call.headers, ...visitor }, token: await accessToken() });
  } catch (error) {
    if (isApiError(error) && error.status === 401 && onUnauthenticated === "redirect") {
      redirect(loginUrl({ next: await currentPath(), reason: "expired" }));
    }
    throw error;
  }
}

export const apiGet = <T>(path: string, query?: Record<string, QueryValue>): Promise<T> =>
  apiFetch<T>(path, query ? { query } : {});

export const apiPost = <T>(path: string, body?: unknown): Promise<T> => apiFetch<T>(path, { method: "POST", body });

export const apiPatch = <T>(path: string, body?: unknown): Promise<T> => apiFetch<T>(path, { method: "PATCH", body });

export const apiPut = <T>(path: string, body?: unknown): Promise<T> => apiFetch<T>(path, { method: "PUT", body });

export const apiDelete = <T>(path: string): Promise<T> => apiFetch<T>(path, { method: "DELETE" });

/**
 * A file from the API (a download), read as the signed-in person, as a response whose body can be passed straight
 * on. Refusals throw ApiError – "no longer signed in" too, unless `returnTo` is given: then the person goes to the
 * sign-in page and comes back to `returnTo` (the page they downloaded from – not the download address, which would
 * leave them on the sign-in page). Leave it out when the download is fetched by script, which can't follow a redirect
 * to a page and answers 401 in JSON instead (the Download menu's /downloads route).
 */
export async function apiDownload(
  path: string,
  options: { query?: Record<string, QueryValue>; signal?: AbortSignal; returnTo?: string },
): Promise<Response> {
  try {
    return await openApiDownload(path, {
      query: options.query,
      signal: options.signal,
      headers: portalHeaders((await headers()).get("x-forwarded-for")),
      token: await accessToken(),
    });
  } catch (error) {
    if (isApiError(error) && error.status === 401 && options.returnTo !== undefined) {
      redirect(loginUrl({ next: options.returnTo, reason: "expired" }));
    }
    throw error;
  }
}
