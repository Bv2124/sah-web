import { ACCESS_EXPIRY_MARGIN_SECONDS } from "./constants";

/**
 * Reads the `exp` claim (seconds since 1970) from a JWT **without checking its signature**.
 * Only for deciding when to ask for a new token – the API is what actually trusts or rejects a token.
 */
export function readTokenExpiry(token: string): number | null {
  const payload = token.split(".")[1];
  if (!payload) return null;
  try {
    const base64 = payload.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(payload.length / 4) * 4, "=");
    const claims: unknown = JSON.parse(atob(base64));
    if (typeof claims !== "object" || claims === null) return null;
    const exp = (claims as Record<string, unknown>)["exp"];
    return typeof exp === "number" && Number.isFinite(exp) ? exp : null;
  } catch {
    return null;
  }
}

/** Whole seconds the token stays usable, keeping a safety margin. 0 when it has run out or can't be read. */
export function usableSeconds(token: string, nowMs: number, marginSeconds = ACCESS_EXPIRY_MARGIN_SECONDS): number {
  const exp = readTokenExpiry(token);
  if (exp === null) return 0;
  return Math.max(0, Math.floor(exp - nowMs / 1000 - marginSeconds));
}

export const isTokenUsable = (token: string, nowMs: number, marginSeconds?: number): boolean =>
  usableSeconds(token, nowMs, marginSeconds) > 0;
