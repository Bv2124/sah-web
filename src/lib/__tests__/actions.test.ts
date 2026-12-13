import { describe, expect, it } from "vitest";
import { z } from "zod";
import { failed, succeeded } from "../action";
import { invalidInput, runAction } from "../actions";
import { ApiError } from "../api-error";

describe("runAction", () => {
  it("wraps what worked", async () => {
    expect(await runAction(async () => ({ id: 1 }))).toEqual({ ok: true, data: { id: 1 } });
  });

  it("hands the API's refusal to the form in the API's own words, with fields and reasons", async () => {
    const refusal = new ApiError(422, "NOT_ELIGIBLE_FOR_PROMOTION", "This trainee isn't ready to be promoted yet.", {
      fields: { role: "No." },
      reasons: ["Complete all trainings (1 of 2 done)."],
    });
    expect(await runAction(() => Promise.reject(refusal))).toEqual({
      ok: false,
      error: {
        code: "NOT_ELIGIBLE_FOR_PROMOTION",
        message: "This trainee isn't ready to be promoted yet.",
        fields: { role: "No." },
        reasons: ["Complete all trainings (1 of 2 done)."],
      },
    });
  });

  it("leaves out fields and reasons that aren't there", async () => {
    const result = await runAction(() => Promise.reject(new ApiError(409, "INVALID_STATUS", "Already done.")));
    expect(result).toEqual({ ok: false, error: { code: "INVALID_STATUS", message: "Already done." } });
  });

  it("does not swallow anything that isn't an API refusal (Next's own redirect to sign in, a bug)", async () => {
    const redirectLike = Object.assign(new Error("NEXT_REDIRECT"), { digest: "NEXT_REDIRECT;replace;/login;307;" });
    await expect(runAction(() => Promise.reject(redirectLike))).rejects.toBe(redirectLike);
    await expect(runAction(() => Promise.reject(new TypeError("bug")))).rejects.toThrow("bug");
  });
});

describe("invalidInput", () => {
  it("gives the first message of each field", () => {
    const parsed = z.object({ name: z.string().min(2, "Too short."), age: z.number("Number please.") }).safeParse({ name: "A", age: "x" });
    expect(parsed.success).toBe(false);
    if (parsed.success) return;
    expect(invalidInput(parsed.error)).toEqual({
      ok: false,
      error: { code: "VALIDATION_ERROR", message: "Please check the highlighted details.", fields: { name: "Too short.", age: "Number please." } },
    });
  });

  it("names a whole-form problem 'form'", () => {
    const parsed = z.object({ a: z.string().optional() }).refine((v) => v.a !== undefined, "Change at least one thing.").safeParse({});
    if (parsed.success) throw new Error("expected a failure");
    expect(invalidInput(parsed.error)).toMatchObject({ error: { fields: { form: "Change at least one thing." } } });
  });
});

describe("result helpers", () => {
  it("build the two shapes", () => {
    expect(succeeded(5)).toEqual({ ok: true, data: 5 });
    expect(failed("X", "Nope")).toEqual({ ok: false, error: { code: "X", message: "Nope" } });
    expect(failed("X", "Nope", { a: "b" })).toEqual({ ok: false, error: { code: "X", message: "Nope", fields: { a: "b" } } });
  });
});
