import type { NextRequest } from "next/server";
import { z } from "zod";
import { callApi } from "@/lib/api-core";
import { isApiError } from "@/lib/api-error";
import { clientHeaders, errorResponse, failure, noStoreJson, rejectCrossSite } from "@/lib/auth/route-helpers";

const body = z.object({
  token: z.string().min(1, "This reset link isn't complete.").max(200, "This reset link isn't right."),
  newPassword: z.string().min(1, "Choose a new password.").max(200, "That password is too long."),
});

/**
 * "Forgot password", step 2: the emailed token and a new password. The API checks the password rules and ends every
 * session, so nothing is signed in afterwards – the person goes to the sign-in page. No cookies are read or set.
 */
export async function POST(request: NextRequest) {
  const blocked = rejectCrossSite(request);
  if (blocked) return blocked;

  const parsed = body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    const fields: Record<string, string> = {};
    for (const issue of parsed.error.issues) fields[String(issue.path[0] ?? "form")] ??= issue.message;
    return failure(400, "VALIDATION_ERROR", "Please check the highlighted details.", fields);
  }
  try {
    await callApi("/auth/reset-password", { method: "POST", body: parsed.data, headers: clientHeaders(request) });
  } catch (error) {
    if (isApiError(error)) return errorResponse(error);
    throw error;
  }
  return noStoreJson({ ok: true });
}
