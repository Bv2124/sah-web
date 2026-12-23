// Live updates in the browser (docs/API.md → Socket.io). The page can't read its own httpOnly cookies, so it asks the
// portal's server for a short-lived "socket token" and connects with that. Browser code only – never import this from a server component.
import { io, type Socket } from "socket.io-client";
import type { ChatMessage, LocationChanged, Notification, RequestUpdated, ServiceStatus } from "@/types/api";

/** Events the server pushes to the portal. Chat and location only arrive for a service the page has joined (`service:join`). */
export interface LiveEvents {
  "notification:new": (notification: Notification) => void;
  "service:updated": (update: { serviceId: string; status: ServiceStatus }) => void;
  "request:updated": (update: RequestUpdated) => void;
  "location:changed": (point: LocationChanged) => void;
  "chat:new": (message: ChatMessage) => void;
}

/** The acknowledgement every event the portal sends gets (docs/API.md → Socket.io). */
export type Ack<T extends object = object> = ({ ok: true } & T) | { ok: false; error: { code: string; message: string } };

/** Events the portal sends. Joining a service is what makes its location (and chat) arrive. */
export interface SendEvents {
  "service:join": (payload: { serviceId: string }, ack: (response: Ack<{ track: boolean }>) => void) => void;
  "service:leave": (payload: { serviceId: string }, ack: (response: Ack) => void) => void;
}

/** The person's session is over; reconnecting can't help. */
export class SessionEndedError extends Error {
  constructor() {
    super("Your session has ended.");
    this.name = "SessionEndedError";
  }
}

/**
 * Gets a socket token, quietly renewing the session once if the access token has lapsed. The token is only good for
 * about five minutes – the connection is rebuilt with a fresh one each time it drops.
 */
export async function fetchSocketToken(fetchImpl: typeof fetch = fetch, retryPauseMs = 600): Promise<string> {
  const ask = () => fetchImpl("/api/session/socket-token", { method: "POST", credentials: "same-origin" });
  const renew = () => fetchImpl("/api/session/refresh", { method: "POST", credentials: "same-origin" });

  let response = await ask();
  if (response.status === 401) {
    let renewed = await renew();
    if (renewed.status === 401) {
      // The refresh token may have been used a moment ago by another request (a page navigation renewing the session):
      // that request's new cookies are about to arrive. Look again once before giving up.
      await new Promise((resolve) => setTimeout(resolve, retryPauseMs));
      renewed = await renew();
    }
    if (!renewed.ok) {
      // Only a refused refresh ends the session. "Too many attempts" or the API being down is temporary: throw a plain
      // error so the connection tries again later instead of stopping live updates for good.
      if (renewed.status === 400 || renewed.status === 401 || renewed.status === 403) throw new SessionEndedError();
      throw new Error("Could not renew the session for live updates.");
    }
    response = await ask();
  }
  if (response.status === 401) throw new SessionEndedError();
  if (!response.ok) throw new Error("Could not get a live-updates token.");

  const body: unknown = await response.json();
  const token = typeof body === "object" && body !== null ? (body as Record<string, unknown>)["token"] : undefined;
  if (typeof token !== "string" || token.length === 0) throw new Error("Could not get a live-updates token.");
  return token;
}

/** 1 s, 2 s, 4 s … up to 30 s between attempts. */
export const reconnectDelayMs = (attempt: number): number => Math.min(30_000, 1000 * 2 ** Math.max(0, attempt));

/**
 * Where the live connection goes. NEXT_PUBLIC_ values are fixed when the portal is built. A production build without
 * one simply has no live connection (pages still refresh on a timer) rather than guessing an address.
 */
export function socketUrl(): string | null {
  const configured = process.env.NEXT_PUBLIC_SOCKET_URL?.trim();
  if (configured) return configured;
  return process.env.NODE_ENV === "production" ? null : "http://localhost:4000";
}

export type LiveSocket = Socket<LiveEvents, SendEvents>;

export interface LiveConnection {
  socket: LiveSocket;
  close: () => void;
}

/**
 * Opens the live connection and keeps it open: the server ends it when the socket token runs out, and the network
 * comes and goes, so every drop (except our own close) is followed by a reconnect with a fresh token.
 * Returns null when no address is configured.
 */
export function connectLive(): LiveConnection | null {
  const url = socketUrl();
  if (!url) return null;

  let attempt = 0;
  let stopped = false;
  let timer: ReturnType<typeof setTimeout> | undefined;

  const socket: LiveSocket = io(url, {
    transports: ["websocket"],
    autoConnect: false,
    reconnection: false, // handled below, because a refused connection is not retried by socket.io itself
    auth: (callback) => {
      fetchSocketToken()
        .then((token) => callback({ token }))
        .catch((error: unknown) => {
          if (error instanceof SessionEndedError) stopped = true;
          callback({ token: "" }); // the server refuses an empty token; we stop or retry below
        });
    },
  });

  const retrySoon = () => {
    if (stopped) return;
    clearTimeout(timer);
    timer = setTimeout(() => socket.connect(), reconnectDelayMs(attempt++));
  };

  socket.on("connect", () => {
    attempt = 0;
  });
  socket.on("connect_error", retrySoon);
  socket.on("disconnect", (reason) => {
    if (reason !== "io client disconnect") retrySoon();
  });
  socket.connect();

  return {
    socket,
    close: () => {
      stopped = true;
      clearTimeout(timer);
      socket.close();
    },
  };
}

let shared: { connection: LiveConnection; users: number } | null = null;

/**
 * The one live connection of this browser tab, shared by everything on the page that listens (page refreshes, a live
 * map…), so a new feature adds listeners instead of connections. Call `release` when done (an effect's clean-up); the
 * connection closes when its last user lets go. Remove your own listeners before releasing. Null when live updates
 * aren't configured.
 */
export function acquireLive(connect: () => LiveConnection | null = connectLive): { socket: LiveSocket; release: () => void } | null {
  if (!shared) {
    const connection = connect();
    if (!connection) return null;
    shared = { connection, users: 0 };
  }
  const current = shared;
  current.users += 1;
  let released = false;
  return {
    socket: current.connection.socket,
    release: () => {
      if (released) return;
      released = true;
      current.users -= 1;
      if (current.users === 0 && shared === current) {
        shared = null;
        current.connection.close();
      }
    },
  };
}
