import type { ApiErrorBody } from "@/types/api";

/** An error answered by the API (or a failure to reach it), in the API's own error shape (docs/SPEC.md §15). */
export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly fields: Record<string, string> | undefined;
  readonly retryAfterSeconds: number | undefined;
  /** Plain-text reasons some refusals carry (why a trainee can't be promoted yet). */
  readonly reasons: string[] | undefined;

  constructor(
    status: number,
    code: string,
    message: string,
    extras: { fields?: Record<string, string>; retryAfterSeconds?: number; reasons?: string[] } = {},
  ) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.fields = extras.fields;
    this.retryAfterSeconds = extras.retryAfterSeconds;
    this.reasons = extras.reasons;
  }

  /** The same body the API sends, so a handler can pass it straight on to the browser. */
  toBody(): ApiErrorBody {
    return {
      error: {
        code: this.code,
        message: this.message,
        ...(this.fields ? { fields: this.fields } : {}),
        ...(this.retryAfterSeconds !== undefined ? { retryAfterSeconds: this.retryAfterSeconds } : {}),
        ...(this.reasons ? { reasons: this.reasons } : {}),
      },
    };
  }
}

export const isApiError = (error: unknown): error is ApiError => error instanceof ApiError;

export const UNREACHABLE_MESSAGE = "We can't reach S@H right now. Please try again in a moment.";
const SERVER_MESSAGE = "Something went wrong on our side. Please try again.";

function fallbackMessage(status: number): string {
  if (status === 429) return "Too many attempts. Please wait a moment and try again.";
  return status >= 500 ? SERVER_MESSAGE : "Something went wrong. Please try again.";
}

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null;

const asReasons = (value: unknown): string[] | undefined => {
  if (!Array.isArray(value)) return undefined;
  const reasons = value.filter((item): item is string => typeof item === "string");
  return reasons.length > 0 ? reasons : undefined;
};

const asFields = (value: unknown): Record<string, string> | undefined => {
  if (!isRecord(value)) return undefined;
  const entries = Object.entries(value).filter((entry): entry is [string, string] => typeof entry[1] === "string");
  return entries.length > 0 ? Object.fromEntries(entries) : undefined;
};

/** Turns a failed response into an ApiError, whether or not the body is the API's error shape (a proxy may answer with HTML). */
export async function readApiError(response: Response): Promise<ApiError> {
  let body: unknown;
  try {
    body = await response.json();
  } catch {
    body = undefined;
  }
  const error = isRecord(body) && isRecord(body["error"]) ? body["error"] : undefined;
  const code = typeof error?.["code"] === "string" ? error["code"] : response.status >= 500 ? "SERVER_ERROR" : "REQUEST_FAILED";
  const message = typeof error?.["message"] === "string" ? error["message"] : fallbackMessage(response.status);
  const retry = error?.["retryAfterSeconds"];
  return new ApiError(response.status, code, message, {
    fields: asFields(error?.["fields"]),
    retryAfterSeconds: typeof retry === "number" ? retry : undefined,
    reasons: asReasons(error?.["reasons"]),
  });
}
