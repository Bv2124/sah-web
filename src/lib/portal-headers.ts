import "server-only";

/**
 * Tells the API which visitor a call is for, so its rate limits don't count the whole portal as one address. Sent only
 * when PORTAL_SHARED_SECRET is set (the same value as the API's). The last X-Forwarded-For entry is the one added by the
 * portal's own host; anything before it could have been typed by the visitor.
 */
export function portalHeaders(forwardedFor: string | null | undefined): Record<string, string> {
  const secret = process.env.PORTAL_SHARED_SECRET?.trim();
  const address = forwardedFor?.split(",").at(-1)?.trim();
  return secret && address ? { "X-Portal-Secret": secret, "X-Portal-Client-IP": address } : {};
}
