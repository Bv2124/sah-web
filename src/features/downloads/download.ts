// The browser side of a download: have the browser fetch the portal's /downloads file itself (streamed to disk, never held
// in the page), turn a refusal into plain words, and report what was saved. The words and the file-name reading are pure, so they are tested without a browser.
import { formatCount } from "@/features/reports/numbers";
import { loginUrl } from "@/lib/auth/urls";
import type { FileQuery } from "./file-query";
import { HANDOFF_COOKIE_PATH, cookieValue, decodeNote, handoffCookieName, newHandoffToken, withHandoff } from "./handoff";

export const SESSION_ENDED = "Your session has ended. Sign in again to download.";
export const UNREACHABLE = "We couldn't reach S@H. Check your connection and try again.";
export const CUT_SHORT = "The download stopped before the end. Please try again.";
export const TOO_MANY = "Too many downloads at once. Please wait a moment and try again.";
export const SERVER_TROUBLE = "Something went wrong on our side. Please try again.";
export const GENERIC_TROUBLE = "Something went wrong. Please try again.";

/** A download that didn't work, in words for a toast. `signIn`: the way forward is to sign in again. */
export class DownloadProblem extends Error {
  readonly signIn: boolean;

  constructor(message: string, options: { signIn?: boolean } = {}) {
    super(message);
    this.name = "DownloadProblem";
    this.signIn = options.signIn ?? false;
  }
}

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null;
const isText = (value: unknown): value is string => typeof value === "string" && value.trim() !== "";

/**
 * The words for a refused download: the server's own message – a field's message first, since a menu has no fields
 * to highlight – or, when it sent none (a proxy's error page), words for the kind of failure.
 */
export function problemFor(status: number, body: unknown): DownloadProblem {
  if (status === 401) return new DownloadProblem(SESSION_ENDED, { signIn: true });
  const error = isRecord(body) && isRecord(body["error"]) ? body["error"] : {};
  const { fields, message } = error;
  const fieldMessages = isRecord(fields) ? Object.values(fields).filter(isText) : [];
  const words = fieldMessages[0] ?? (isText(message) ? message : undefined);
  if (words) return new DownloadProblem(words);
  if (status === 429) return new DownloadProblem(TOO_MANY);
  return new DownloadProblem(status >= 500 ? SERVER_TROUBLE : GENERIC_TROUBLE);
}

/** The download's address: the list's route, the page's own address (its tab and filters), then the file wanted. */
export function downloadUrl(list: string, pageSearch: string, file: FileQuery): string {
  const params = new URLSearchParams(pageSearch);
  for (const [key, value] of Object.entries(file)) params.set(key, String(value));
  return `/downloads/${encodeURIComponent(list)}?${params.toString()}`;
}

/** A name that is safe to save under: no folders, no control characters. */
function safeName(name: string): string | null {
  const cleaned = name.replace(/[\u0000-\u001f\u007f]/g, "").replace(/[\\/]/g, "-").trim();
  return cleaned === "" ? null : cleaned;
}

/**
 * The file name a response asks to be saved under, or null. `filename*` (RFC 5987: UTF-8, percent-encoded) wins over
 * the plain `filename`, as RFC 6266 says – it is the one that can carry any script.
 */
export function fileNameFrom(disposition: string | null): string | null {
  if (!disposition) return null;
  const extended = /filename\*\s*=\s*([^']*)'[^']*'([^;]+)/i.exec(disposition);
  if (extended && /^utf-8$/i.test(extended[1]!.trim())) {
    try {
      const name = safeName(decodeURIComponent(extended[2]!.trim()));
      if (name) return name;
    } catch {
      // Broken percent-encoding: fall back to the plain name.
    }
  }
  const quoted = /filename\s*=\s*"((?:\\.|[^"\\])*)"/i.exec(disposition);
  if (quoted) return safeName(quoted[1]!.replace(/\\(.)/g, "$1"));
  const bare = /filename\s*=\s*([^";]+)/i.exec(disposition);
  return bare ? safeName(bare[1]!) : null;
}

/** How many rows match the filters, and how many the file holds (fewer for a document or an image that is cut). */
export interface RowCounts {
  total: number | null;
  included: number | null;
}

const count = (value: string | null): number | null => (value !== null && /^\d+$/.test(value.trim()) ? Number(value) : null);

/** X-Total-Rows and X-Rows-Included. Spreadsheets hold every row, so they send only the total. */
export const rowCountsFrom = (headers: Headers): RowCounts => ({
  total: count(headers.get("x-total-rows")),
  included: count(headers.get("x-rows-included")),
});

/** "120 rows", or "first 5,000 of 12,345 rows – use CSV or Excel for all" when the file holds only part of the list. */
export function rowsInWords({ total, included }: RowCounts): string | null {
  if (total === null) return null;
  if (included !== null && included < total) {
    return `first ${formatCount(included)} of ${formatCount(total)} rows – use CSV or Excel for all`;
  }
  if (total === 0) return "no rows match these filters";
  return `${formatCount(total)} ${total === 1 ? "row" : "rows"}`;
}

/** What was saved, for the toast. */
export interface SavedDownload {
  fileName: string;
  rows: RowCounts;
}

/** The toast's line under "Your PDF is ready": "sah-services-2026-12-11-1405.pdf · 120 rows". */
export const savedInWords = (saved: SavedDownload): string => [saved.fileName, rowsInWords(saved.rows)].filter(Boolean).join(" · ");

/**
 * Asks the portal for a download and resolves with its response once the file is on its way. Anything else is thrown
 * as a DownloadProblem – except a cancel, which is thrown as it came (an AbortError) for the caller to recognise.
 */
export async function requestDownload(url: string, signal: AbortSignal): Promise<Response> {
  let response: Response;
  try {
    response = await fetch(url, { credentials: "same-origin", cache: "no-store", signal });
  } catch (error) {
    if (signal.aborted) throw error;
    throw new DownloadProblem(UNREACHABLE);
  }
  // Signed out with nothing left to renew the session: the portal's lock (proxy.ts) sends the request on to the
  // sign-in page, and fetch follows it there.
  if (response.redirected && new URL(response.url).pathname === "/login") {
    throw new DownloadProblem(SESSION_ENDED, { signIn: true });
  }
  if (!response.ok) throw problemFor(response.status, await response.json().catch(() => null));
  return response;
}

/** How often the page looks for the route's note, and how long it waits for the file to start (a very big export). */
export const HANDOFF_POLL_MS = 200;
export const HANDOFF_GIVE_UP_MS = 15 * 60_000;

/** What the browser does for the hand-off – replaceable so the waiting logic is tested without a browser. */
export interface HandoffBrowser {
  /** Points the window at the file's address: the browser then fetches and saves it itself. */
  start: (url: string) => void;
  /** Stops a request that hasn't started saving yet. */
  stop: () => void;
  /** The text of `document.cookie`. */
  cookies: () => string;
  /** Removes the note once it has been read. */
  forget: (cookieName: string) => void;
  sleep: (ms: number, signal: AbortSignal) => Promise<void>;
  now: () => number;
}

const sleepUnlessAborted = (ms: number, signal: AbortSignal) =>
  new Promise<void>((resolve) => {
    const timer = window.setTimeout(done, ms);
    signal.addEventListener("abort", done, { once: true });
    function done() {
      window.clearTimeout(timer);
      signal.removeEventListener("abort", done);
      resolve();
    }
  });

const realBrowser = (): HandoffBrowser => ({
  start: (url) => window.location.assign(url),
  stop: () => window.stop(),
  cookies: () => document.cookie,
  forget: (cookieName) => {
    document.cookie = `${cookieName}=; Path=${HANDOFF_COOKIE_PATH}; Max-Age=0; SameSite=Lax`;
  },
  sleep: sleepUnlessAborted,
  now: () => Date.now(),
});

/**
 * Has the browser fetch and save a file the API made – the page never holds it, so a very big export costs no
 * memory here. The route leaves a note in a cookie when the API has answered (see handoff.ts): this waits for it and
 * turns it into the saved file's name and row counts, or into the refusal's words. `fallbackName` is used only if
 * the response doesn't name the file. Cancel (the signal) stops a request that hasn't started saving yet.
 */
export async function downloadFile(
  url: string,
  signal: AbortSignal,
  fallbackName: string,
  browser: HandoffBrowser = realBrowser(),
): Promise<SavedDownload> {
  signal.throwIfAborted();
  const token = newHandoffToken();
  const cookieName = handoffCookieName(token);
  const startedAt = browser.now();
  browser.start(withHandoff(url, token));

  for (;;) {
    const raw = cookieValue(browser.cookies(), cookieName);
    if (raw !== null) {
      browser.forget(cookieName);
      const note = decodeNote(raw);
      if (note.status === "ok") {
        return { fileName: note.fileName ?? fallbackName, rows: { total: note.total, included: note.included } };
      }
      throw problemFor(note.http, note.message ? { error: { code: note.code, message: note.message } } : null);
    }
    if (signal.aborted) {
      browser.stop();
      signal.throwIfAborted();
    }
    if (browser.now() - startedAt > HANDOFF_GIVE_UP_MS) {
      browser.stop();
      throw new DownloadProblem(CUT_SHORT);
    }
    await browser.sleep(HANDOFF_POLL_MS, signal);
  }
}

/**
 * How long a saved file's temporary address is kept. Some browsers only start reading the file after click() has
 * returned, so it can't be revoked at once; a short wait costs nothing but memory for a few seconds.
 */
export const REVOKE_AFTER_MS = 10_000;

/** Saves a file the browser holds (the share image – a small PNG the page drew itself), under the given name, through a temporary object URL. */
export function saveFile(blob: Blob, fileName: string): void {
  const href = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = href;
  link.download = fileName;
  link.hidden = true;
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(href), REVOKE_AFTER_MS);
}

/** The sign-in page, coming back to this list afterwards. */
export const signInAgainUrl = (): string => loginUrl({ next: `${window.location.pathname}${window.location.search}`, reason: "expired" });
