import { describe, expect, it, vi } from "vitest";
import { SessionEndedError, acquireLive, fetchSocketToken, reconnectDelayMs, socketUrl, type LiveConnection } from "../socket";

const reply = (status: number, body: unknown = {}) => new Response(JSON.stringify(body), { status });

describe("fetchSocketToken", () => {
  it("asks the portal's server for a token", async () => {
    const fetchMock = vi.fn(async () => reply(200, { token: "socket-abc", expiresInSeconds: 300 }));
    await expect(fetchSocketToken(fetchMock as unknown as typeof fetch)).resolves.toBe("socket-abc");
    expect(fetchMock).toHaveBeenCalledWith("/api/session/socket-token", { method: "POST", credentials: "same-origin" });
  });

  it("renews the session once and tries again when the access token has lapsed", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(reply(401))
      .mockResolvedValueOnce(reply(200, { ok: true })) // /api/session/refresh
      .mockResolvedValueOnce(reply(200, { token: "fresh" }));
    await expect(fetchSocketToken(fetchMock as unknown as typeof fetch)).resolves.toBe("fresh");
    expect(fetchMock.mock.calls.map((call) => call[0])).toEqual([
      "/api/session/socket-token",
      "/api/session/refresh",
      "/api/session/socket-token",
    ]);
  });

  it("gives up with SessionEndedError when the session cannot be renewed", async () => {
    // The refresh is tried twice (the second after a short pause) before the session counts as ended.
    const fetchMock = vi.fn().mockResolvedValueOnce(reply(401)).mockResolvedValueOnce(reply(401)).mockResolvedValueOnce(reply(401));
    await expect(fetchSocketToken(fetchMock as unknown as typeof fetch, 0)).rejects.toBeInstanceOf(SessionEndedError);
  });

  it("gives up when it is still refused after renewing", async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(reply(401)).mockResolvedValueOnce(reply(200)).mockResolvedValueOnce(reply(401));
    await expect(fetchSocketToken(fetchMock as unknown as typeof fetch)).rejects.toBeInstanceOf(SessionEndedError);
  });

  it("fails on any other error, without ending the session", async () => {
    const fetchMock = vi.fn(async () => reply(503));
    const error = await fetchSocketToken(fetchMock as unknown as typeof fetch).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(Error);
    expect(error).not.toBeInstanceOf(SessionEndedError);
  });

  it("rejects an answer without a token", async () => {
    const fetchMock = vi.fn(async () => reply(200, { token: "" }));
    await expect(fetchSocketToken(fetchMock as unknown as typeof fetch)).rejects.toThrow();
  });
});

describe("reconnectDelayMs", () => {
  it("backs off 1 s, 2 s, 4 s … and stops growing at 30 s", () => {
    expect([0, 1, 2, 3, 4, 5, 6, 20].map(reconnectDelayMs)).toEqual([1000, 2000, 4000, 8000, 16000, 30000, 30000, 30000]);
  });

  it("never goes below 1 s", () => {
    expect(reconnectDelayMs(-3)).toBe(1000);
  });
});

describe("socketUrl", () => {
  it("uses the configured address", () => {
    vi.stubEnv("NEXT_PUBLIC_SOCKET_URL", "https://live.example");
    expect(socketUrl()).toBe("https://live.example");
    vi.unstubAllEnvs();
  });

  it("points at the local API in development when nothing is set", () => {
    vi.stubEnv("NEXT_PUBLIC_SOCKET_URL", "");
    vi.stubEnv("NODE_ENV", "development");
    expect(socketUrl()).toBe("http://localhost:4000");
    vi.unstubAllEnvs();
  });

  it("has no live connection in a production build without an address, rather than guessing", () => {
    vi.stubEnv("NEXT_PUBLIC_SOCKET_URL", "");
    vi.stubEnv("NODE_ENV", "production");
    expect(socketUrl()).toBeNull();
    vi.unstubAllEnvs();
  });
});

describe("acquireLive", () => {
  const fakeConnection = () => ({ socket: { id: Math.random() }, close: vi.fn() }) as unknown as LiveConnection & { close: ReturnType<typeof vi.fn> };

  it("shares one connection between everything on the page and closes it when the last one lets go", () => {
    const connection = fakeConnection();
    const connect = vi.fn(() => connection);
    const first = acquireLive(connect)!;
    const second = acquireLive(connect)!;
    expect(connect).toHaveBeenCalledTimes(1);
    expect(second.socket).toBe(first.socket);

    first.release();
    first.release(); // letting go twice counts once
    expect(connection.close).not.toHaveBeenCalled();
    second.release();
    expect(connection.close).toHaveBeenCalledTimes(1);
  });

  it("opens a fresh connection after the old one was closed", () => {
    const connect = vi.fn(fakeConnection);
    acquireLive(connect)!.release();
    acquireLive(connect)!.release();
    expect(connect).toHaveBeenCalledTimes(2);
  });

  it("gives nothing when live updates aren't configured", () => {
    expect(acquireLive(() => null)).toBeNull();
  });
});
