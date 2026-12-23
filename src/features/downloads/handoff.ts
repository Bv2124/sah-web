// How a download reaches the disk without passing through the page's memory.
//
// The Download menu used to fetch the file by script and keep it as a Blob – a 100 MB export then sat in the
// browser's memory (twice, while it was turned into a file). Now the browser itself fetches it: the menu points the
// window at the route's address and the browser streams the attachment straight to disk. A page can't see how such
// a request went, so the route leaves a short note in a cookie named after a one-time token the page chose:
//
//   success → status=ok&total=…&included=…&file=…        (the row-count toast and the file name still work)
//   refusal → status=error&http=429&code=…&message=…     (and the response itself is an empty 204, so the browser
//                                                          saves nothing and the page stays where it is)
//
// Pure helpers only (no Next, no DOM), so both sides and the tests share them. The note holds no secrets: a
// file name, row counts, and a friendly message.

/** Added to the address so the route knows this request is a browser-handled download and which note to leave. */
const DELIVERY_PARAM = "delivery";
const TOKEN_PARAM = "token";

const TOKEN_PATTERN = /^[A-Za-z0-9]{8,64}$/;
const COOKIE_PREFIX = "sah_dl_";
/** The cookie only has to survive until the page has read it. */
export const HANDOFF_COOKIE_MAX_AGE_SECONDS = 120;
/** Where the note is sent: only to the downloads route, nowhere else. */
export const HANDOFF_COOKIE_PATH = "/downloads";

/** A fresh, hard-to-guess token for one download (letters and digits only, so it is safe in an address and a cookie name). */
export const newHandoffToken = (random: () => string = () => crypto.randomUUID()): string => random().replace(/-/g, "");

export const handoffCookieName = (token: string): string => `${COOKIE_PREFIX}${token}`;

/** The token in a download address, or null when the request is an ordinary (script-read) one. */
export function handoffTokenFrom(params: URLSearchParams): string | null {
  if (params.get(DELIVERY_PARAM) !== "file") return null;
  const token = params.get(TOKEN_PARAM);
  return token !== null && TOKEN_PATTERN.test(token) ? token : null;
}

/** The download's address with the hand-off asked for. */
export function withHandoff(url: string, token: string): string {
  const [path = "", query = ""] = url.split("?", 2);
  const params = new URLSearchParams(query);
  params.set(DELIVERY_PARAM, "file");
  params.set(TOKEN_PARAM, token);
  return `${path}?${params.toString()}`;
}

export type HandoffNote =
  | { status: "ok"; total: number | null; included: number | null; fileName: string | null }
  | { status: "error"; http: number; code: string | null; message: string | null };

const MAX_MESSAGE_LENGTH = 300;

const whole = (value: string | null): number | null => (value !== null && /^\d+$/.test(value) ? Number(value) : null);

/** The note, as the cookie's value. */
export function encodeNote(note: HandoffNote): string {
  const params = new URLSearchParams();
  params.set("status", note.status);
  if (note.status === "ok") {
    if (note.total !== null) params.set("total", String(note.total));
    if (note.included !== null) params.set("included", String(note.included));
    if (note.fileName) params.set("file", note.fileName);
  } else {
    params.set("http", String(note.http));
    if (note.code) params.set("code", note.code);
    if (note.message) params.set("message", note.message.slice(0, MAX_MESSAGE_LENGTH));
  }
  return params.toString();
}

/** Reads a cookie's value back. Anything unreadable is an error note, so the page never waits for ever. */
export function decodeNote(value: string): HandoffNote {
  const params = new URLSearchParams(value);
  if (params.get("status") === "ok") {
    return { status: "ok", total: whole(params.get("total")), included: whole(params.get("included")), fileName: params.get("file") };
  }
  return { status: "error", http: whole(params.get("http")) ?? 500, code: params.get("code"), message: params.get("message") };
}

/** The value of one cookie from `document.cookie`'s text, or null. */
export function cookieValue(cookieText: string, name: string): string | null {
  for (const part of cookieText.split(";")) {
    const index = part.indexOf("=");
    if (index === -1) continue;
    if (part.slice(0, index).trim() === name) return part.slice(index + 1).trim();
  }
  return null;
}

const rowsHeader = (headers: Headers, name: string): number | null => whole(headers.get(name)?.trim() ?? null);

/**
 * Leaves the note on a route's response: a good file carries on to the browser with the note added; a refusal is
 * replaced by an empty 204 (the browser then saves nothing and stays on the page) with the refusal in the note.
 * `fileNameFrom` (the page-side header parser) is passed in so this file stays free of it.
 */
export async function withNote(
  response: Response,
  token: string,
  options: { secure: boolean; fileNameFrom: (disposition: string | null) => string | null },
): Promise<Response> {
  // A redirect must stay one: the browser follows it and the hand-off continues at its target.
  if (response.status >= 300 && response.status < 400) return response;
  let note: HandoffNote;
  let result: Response;
  if (response.status >= 200 && response.status < 300 && response.status !== 204) {
    note = {
      status: "ok",
      total: rowsHeader(response.headers, "x-total-rows"),
      included: rowsHeader(response.headers, "x-rows-included"),
      fileName: options.fileNameFrom(response.headers.get("content-disposition")),
    };
    result = response;
  } else {
    const body: unknown = await response
      .clone()
      .json()
      .catch(() => null);
    const error = typeof body === "object" && body !== null && "error" in body ? (body as { error?: unknown }).error : null;
    const record = typeof error === "object" && error !== null ? (error as Record<string, unknown>) : {};
    const fields = typeof record["fields"] === "object" && record["fields"] !== null ? Object.values(record["fields"] as Record<string, unknown>) : [];
    const fieldMessage = fields.find((value): value is string => typeof value === "string" && value.trim() !== "");
    const message = fieldMessage ?? (typeof record["message"] === "string" ? record["message"] : null);
    note = { status: "error", http: response.status, code: typeof record["code"] === "string" ? record["code"] : null, message };
    result = new Response(null, { status: 204, headers: { "Cache-Control": "no-store" } });
  }
  const cookie = [
    `${handoffCookieName(token)}=${encodeNote(note)}`,
    `Path=${HANDOFF_COOKIE_PATH}`,
    `Max-Age=${HANDOFF_COOKIE_MAX_AGE_SECONDS}`,
    "SameSite=Lax",
    ...(options.secure ? ["Secure"] : []),
  ].join("; ");
  const headers = new Headers(result.headers);
  headers.append("Set-Cookie", cookie);
  return new Response(result.body, { status: result.status, statusText: result.statusText, headers });
}
