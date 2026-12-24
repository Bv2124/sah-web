import type { NextRequest } from "next/server";
import { z } from "zod";
import { callApi } from "@/lib/api-core";
import { isApiError } from "@/lib/api-error";
import { setSessionCookies } from "@/lib/auth/cookies";
import { clientHeaders, errorResponse, failure, noStoreJson, rejectCrossSite } from "@/lib/auth/route-helpers";
import { safeNextPath } from "@/lib/auth/safe-redirect";
import { homePathFor } from "@/lib/roles";
import type { AuthResult } from "@/types/api";

const body = z.object({
  email: z.string().trim().min(1, "Enter your email.").max(254, "That email is too long."),
  password: z.string().min(1, "Enter your password.").max(200, "That password is too long."),
  /** Where the person was heading; only a path inside this site is honoured. */
  next: z.string().max(500).optional(),
});

/** Signs in through the API and keeps the tokens in httpOnly cookies. The browser only ever receives the person's details. */
export async function POST(request: NextRequest) {
  const blocked = rejectCrossSite(request);
  if (blocked) return blocked;

  const parsed = body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    const fields: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const field = String(issue.path[0] ?? "form");
      fields[field] ??= issue.message;
    }
    return failure(400, "VALIDATION_ERROR", "Please check the highlighted details.", fields);
  }

  let result: AuthResult;
  try {
    result = await callApi<AuthResult>("/auth/login", {
      method: "POST",
      body: { email: parsed.data.email, password: parsed.data.password },
      headers: clientHeaders(request),
    });
  } catch (error) {
    if (isApiError(error)) return errorResponse(error);
    throw error;
  }

  const response = noStoreJson({
    user: result.user,
    redirectTo: result.user.mustChangePassword ? "/change-password" : safeNextPath(parsed.data.next, homePathFor(result.user.role)),
  });
  setSessionCookies(response, result);
  return response;
}
