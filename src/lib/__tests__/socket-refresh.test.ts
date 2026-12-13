// fetchSocketToken: only a refused refresh ends live updates; a temporary failure must be retried later.
import { describe, expect, it, vi } from "vitest";
import { SessionEndedError, fetchSocketToken } from "@/lib/socket";

const reply = (status: number, body: unknown = {}) => new Response(JSON.stringify(body), { status });

describe("fetchSocketToken when the access token has lapsed", () => {
  it.each([429, 500, 502, 503])("a refresh answering %i is a plain (retryable) error, not 'session ended'", async (status) => {
    const fetchMock = vi.fn().mockResolvedValueOnce(reply(401)).mockResolvedValueOnce(reply(status));
    const error = await fetchSocketToken(fetchMock as unknown as typeof fetch).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(Error);
    expect(error).not.toBeInstanceOf(SessionEndedError);
  });

  it.each([400, 401, 403])("a refresh answering %i ends the session", async (status) => {
    const fetchMock = vi.fn().mockResolvedValueOnce(reply(401)).mockResolvedValueOnce(reply(status));
    await expect(fetchSocketToken(fetchMock as unknown as typeof fetch)).rejects.toBeInstanceOf(SessionEndedError);
  });

  it("a successful refresh gets the token", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(reply(401))
      .mockResolvedValueOnce(reply(200, { ok: true }))
      .mockResolvedValueOnce(reply(200, { token: "sock-1" }));
    await expect(fetchSocketToken(fetchMock as unknown as typeof fetch)).resolves.toBe("sock-1");
  });
});
