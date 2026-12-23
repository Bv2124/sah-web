import { describe, expect, it, vi } from "vitest";
import { succeeded, TRY_AGAIN } from "../action";
import { SESSION_ENDED_MESSAGE, runWithRenewal, type RetryEnv } from "../action-retry";

const env = (overrides: Partial<RetryEnv> = {}): RetryEnv => ({
  takeBlockedNote: vi.fn(() => false),
  renew: vi.fn(async () => "renewed" as const),
  ...overrides,
});

describe("runWithRenewal", () => {
  it("just returns the answer when the action ran", async () => {
    const call = vi.fn(async () => succeeded("done"));
    const e = env();
    expect(await runWithRenewal(call, e)).toEqual({ ok: true, data: "done" });
    expect(call).toHaveBeenCalledTimes(1);
    expect(e.renew).not.toHaveBeenCalled();
  });

  it("renews the session and runs the action once more when the proxy turned it away", async () => {
    const call = vi.fn().mockRejectedValueOnce(new Error("An unexpected response was received from the server.")).mockResolvedValueOnce(succeeded("saved"));
    const e = env({ takeBlockedNote: vi.fn(() => true) });
    expect(await runWithRenewal(call, e)).toEqual({ ok: true, data: "saved" });
    expect(e.renew).toHaveBeenCalledTimes(1);
    expect(call).toHaveBeenCalledTimes(2);
  });

  it("never repeats an action that failed for another reason – it may have been saved", async () => {
    const call = vi.fn().mockRejectedValue(new Error("network down"));
    const e = env();
    expect(await runWithRenewal(call, e)).toMatchObject({ ok: false, error: { code: "REQUEST_FAILED", message: TRY_AGAIN } });
    expect(call).toHaveBeenCalledTimes(1);
    expect(e.renew).not.toHaveBeenCalled();
  });

  it("says the session has ended when it can't be renewed, without running the action", async () => {
    const call = vi.fn().mockRejectedValue(new Error("blocked"));
    const e = env({ takeBlockedNote: vi.fn(() => true), renew: vi.fn(async () => "ended" as const) });
    expect(await runWithRenewal(call, e)).toMatchObject({ ok: false, error: { code: "SESSION_ENDED", message: SESSION_ENDED_MESSAGE } });
    expect(call).toHaveBeenCalledTimes(1);
  });

  it("asks to try again when the renewal itself couldn't be done, or the second try fails too", async () => {
    const call = vi.fn().mockRejectedValue(new Error("blocked"));
    expect(await runWithRenewal(call, env({ takeBlockedNote: () => true, renew: async () => "unavailable" }))).toMatchObject({ error: { message: TRY_AGAIN } });
    const second = vi.fn().mockRejectedValue(new Error("blocked"));
    expect(await runWithRenewal(second, env({ takeBlockedNote: () => true }))).toMatchObject({ error: { message: TRY_AGAIN } });
    expect(second).toHaveBeenCalledTimes(2); // one retry, never more
  });
});
