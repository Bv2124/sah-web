import type { NextRequest } from "next/server";
import { z } from "zod";
import { callApi } from "@/lib/api-core";
import { isApiError } from "@/lib/api-error";
import { clientHeaders, errorResponse, failure, noStoreJson, rejectCrossSite } from "@/lib/auth/route-helpers";

const body = z.object({ email: z.string().trim().min(1, "Enter your email.").max(254, "That email is too long.") });

/**
 * "Forgot password", step 1: asks the API to email a reset link. The API answers the same whether or not the email has
 * an account, and so does this – nothing here (or in the page) may reveal which. No sign-in, no cookies.
 */
export async function POST(request: NextRequest) {
  const blocked = rejectCrossSite(request);
  if (blocked) return blocked;

  const parsed = body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return failure(400, "VALIDATION_ERROR", "Please check the highlighted details.", { email: parsed.error.issues[0]?.message ?? "Enter your email." });
  }
  try {
    await callApi("/auth/forgot-password", { method: "POST", body: parsed.data, headers: clientHeaders(request) });
  } catch (error) {
    if (isApiError(error)) return errorResponse(error);
    throw error;
  }
  return noStoreJson({ ok: true });
}
