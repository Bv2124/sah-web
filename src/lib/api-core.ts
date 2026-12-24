import "server-only";
import { ApiError, UNREACHABLE_MESSAGE, readApiError } from "./api-error";
import { apiBaseUrl } from "./env";

export type QueryValue = string | number | boolean | null | undefined;

export interface CallOptions {
  method?: "GET" | "POST" | "PATCH" | "PUT" | "DELETE";
  /** The person's access token. Sent as `Authorization: Bearer …`. */
  token?: string | undefined;
  /** Sent as JSON. */
  body?: unknown;
  /** Empty, null and undefined values are left out. */
  query?: Record<string, QueryValue>;
  headers?: Record<string, string>;
  /** Default 10 seconds. */
  timeoutMs?: number;
}

const DEFAULT_TIMEOUT_MS = 10_000;

function buildUrl(path: string, query: CallOptions["query"]): string {
  const url = new URL(`${apiBaseUrl()}/api${path.startsWith("/") ? path : `/${path}`}`);
  for (const [key, value] of Object.entries(query ?? {})) {
    if (value === undefined || value === null || value === "") continue;
    url.searchParams.set(key, String(value));
  }
  return url.toString();
}

/**
 * One call to the S@H API. Resolves with the parsed JSON (or undefined for "204 No Content") and throws an
 * ApiError for anything else – including "the API can't be reached", so callers handle a single error type.
 * It knows nothing about cookies or Next.js; `lib/api.ts` adds the signed-in person's token.
 */
export async function callApi<T>(path: string, options: CallOptions = {}): Promise<T> {
  const { method = "GET", token, body, query, headers = {}, timeoutMs = DEFAULT_TIMEOUT_MS } = options;

  // Built outside the try: a missing API_URL is a setup mistake to fail loudly on, not "the API is unreachable".
  const url = buildUrl(path, query);

  let response: Response;
  try {
    response = await fetch(url, {
      method,
      headers: {
        Accept: "application/json",
        ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...headers,
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
      cache: "no-store",
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch {
    // Timeout, refused connection, DNS failure… The person only needs to know it's temporary.
    throw new ApiError(503, "API_UNREACHABLE", UNREACHABLE_MESSAGE);
  }

  if (!response.ok) throw await readApiError(response);
  if (response.status === 204) return undefined as T;

  try {
    return (await response.json()) as T;
  } catch {
    throw new ApiError(502, "BAD_RESPONSE", "Something went wrong on our side. Please try again.");
  }
}

export interface DownloadOptions {
  token?: string | undefined;
  query?: Record<string, QueryValue>;
  /** How long to wait for the API to start answering (default 15 seconds). The file itself may take as long as it needs. */
  timeoutMs?: number;
  /** Stops the call when this signal fires – pass the browser's request, so a cancelled download stops the API's work too. */
  signal?: AbortSignal;
  headers?: Record<string, string>;
}

const DOWNLOAD_TIMEOUT_MS = 15_000;

/**
 * GETs a file from the API (a CSV export) without reading it into memory: resolves with the API's response as soon as
 * its headers arrive, so the body can be passed straight on to the browser. Refusals throw ApiError, as in callApi.
 */
export async function openApiDownload(path: string, options: DownloadOptions = {}): Promise<Response> {
  const { token, query, timeoutMs = DOWNLOAD_TIMEOUT_MS, signal } = options;
  const url = buildUrl(path, query);

  // Not AbortSignal.timeout: that would also cut off a long file halfway. This timer only covers the wait for the headers.
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const stop = () => controller.abort();
  signal?.addEventListener("abort", stop, { once: true });

  let response: Response;
  try {
    response = await fetch(url, {
      method: "GET",
      headers: {
        Accept: "text/csv, application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...options.headers,
      },
      cache: "no-store",
      signal: controller.signal,
    });
  } catch {
    signal?.removeEventListener("abort", stop);
    throw new ApiError(503, "API_UNREACHABLE", UNREACHABLE_MESSAGE);
  } finally {
    clearTimeout(timer);
  }

  if (!response.ok) {
    signal?.removeEventListener("abort", stop);
    throw await readApiError(response);
  }
  return response;
}
