import type { NextRequest } from "next/server";
import { unstable_rethrow } from "next/navigation";
import { fileNameFrom } from "@/features/downloads/download";
import { parseFileQuery } from "@/features/downloads/file-query";
import { handoffTokenFrom, withNote } from "@/features/downloads/handoff";
import { exportRequestFor, isDownloadList } from "@/features/downloads/lists";
import { apiDownload } from "@/lib/api";
import { isApiError } from "@/lib/api-error";
import { errorResponse, failure, rejectCrossSite } from "@/lib/auth/route-helpers";
import { getMeta } from "@/lib/meta";
import { cookieSecure } from "@/lib/env";
import { searchParamsRecord } from "@/lib/query-params";
import { isStaff } from "@/lib/roles";
import { getCurrentUser } from "@/lib/session";

/**
 * A big export can take longer than a platform's default function time (Vercel stops at 10–60 s unless told). This is
 * the longest one download may run, in seconds, where the host reads it (Vercel does; a self-hosted Node server
 * ignores it). Pick one the hosting plan allows.
 */
export const maxDuration = 300;

/** The API's headers a file carries on to the browser: what it is, its name, and how many rows it holds. */
const PASSED_ON = ["content-type", "content-disposition", "cache-control", "x-total-rows", "x-rows-included"] as const;

/**
 * GET /downloads/<list>?format=…&…the list page's own address… → that list, as the API's file, streamed straight
 * through (the portal never holds it). The Download menu fetches it by script, so every refusal is JSON in the API's
 * error shape – never a redirect to a page.
 *
 * Another website can't start a download in the person's name: a request it causes (a link, a redirect) is refused
 * before anything is asked of the API, so nobody's activity log fills with downloads they never made.
 */
export async function GET(request: NextRequest, context: { params: Promise<{ list: string }> }): Promise<Response> {
  const response = await respond(request, context);
  // The Download menu lets the browser save the file itself (it is never held in the page's memory) and so can't see
  // how the request went: it asks for a note in a cookie – the row counts, or the refusal in words. See handoff.ts.
  const token = handoffTokenFrom(request.nextUrl.searchParams);
  return token ? withNote(response, token, { secure: cookieSecure(), fileNameFrom }) : response;
}

async function respond(request: NextRequest, { params }: { params: Promise<{ list: string }> }): Promise<Response> {
  const blocked = rejectCrossSite(request);
  if (blocked) return blocked;
  try {
    const viewer = await getCurrentUser();
    if (!viewer) return failure(401, "UNAUTHENTICATED", "Your session has ended. Sign in again to download.");
    if (!isStaff(viewer.role)) return failure(403, "FORBIDDEN", "Only admins and coordinators can download lists.");

    const { list } = await params;
    if (!isDownloadList(list)) return failure(404, "NOT_FOUND", "There is no list to download at this address.");

    const search = request.nextUrl.searchParams;
    const file = parseFileQuery(search);
    if (!file.ok) return failure(400, "VALIDATION_ERROR", "Please check the highlighted details.", file.fields);

    const { type, filters } = await exportRequestFor(list, searchParamsRecord(search), { viewer: viewer.role, meta: getMeta });
    // The person's own request signal: closing the tab or pressing Cancel stops the API's work too.
    const response = await apiDownload("/reports/export", { query: { ...filters, type, ...file.query }, signal: request.signal });
    return passOn(response);
  } catch (error) {
    unstable_rethrow(error);
    if (isApiError(error)) return errorResponse(error);
    console.error("Download failed:", error); // a bug in the portal, not a refusal – the API's refusals are handled above
    return failure(500, "SERVER_ERROR", "Something went wrong on our side. Please try again.");
  }
}

/** The API's file as the browser gets it: its body unread, its own headers, never cached, never sniffed. */
function passOn(file: Response): Response {
  const headers = new Headers({ "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" });
  for (const name of PASSED_ON) {
    const value = file.headers.get(name);
    if (value !== null) headers.set(name, value);
  }
  return new Response(file.body, { status: 200, headers });
}
