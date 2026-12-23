import { describe, expect, it } from "vitest";
import {
  DEBOUNCE_MS,
  IDLE_AFTER_MS,
  MIN_REFRESH_GAP_MS,
  POLL_CONNECTED_MS,
  POLL_DISCONNECTED_MS,
  refreshDelayMs,
  shouldPoll,
  type PollState,
} from "../refresh-policy";

const base: PollState = { now: 1_000_000, lastRefreshAt: 1_000_000, lastActivityAt: 1_000_000, connected: true, visible: true };
const at = (overrides: Partial<PollState>): PollState => ({ ...base, ...overrides });

describe("shouldPoll", () => {
  it("waits five minutes while the live connection is up", () => {
    expect(shouldPoll(at({ now: base.now + 60_000, lastActivityAt: base.now + 59_000 }))).toBe(false);
    expect(shouldPoll(at({ now: base.now + POLL_CONNECTED_MS - 1, lastActivityAt: base.now + POLL_CONNECTED_MS - 2 }))).toBe(false);
    expect(shouldPoll(at({ now: base.now + POLL_CONNECTED_MS, lastActivityAt: base.now + POLL_CONNECTED_MS - 1000 }))).toBe(true);
  });

  it("falls back to every minute when the connection is down", () => {
    expect(shouldPoll(at({ connected: false, now: base.now + POLL_DISCONNECTED_MS - 1 }))).toBe(false);
    expect(shouldPoll(at({ connected: false, now: base.now + POLL_DISCONNECTED_MS }))).toBe(true);
  });

  it("does nothing in a hidden tab", () => {
    expect(shouldPoll(at({ visible: false, connected: false, now: base.now + 10 * POLL_DISCONNECTED_MS, lastActivityAt: base.now + 10 * POLL_DISCONNECTED_MS }))).toBe(false);
  });

  it("stops after ten minutes without use, and starts again when the person is back", () => {
    const later = base.now + 20 * 60_000;
    expect(shouldPoll(at({ connected: false, now: base.now + IDLE_AFTER_MS, lastActivityAt: base.now }))).toBe(false);
    expect(shouldPoll(at({ connected: false, now: later, lastActivityAt: later - 1000 }))).toBe(true);
  });
});

describe("refreshDelayMs", () => {
  it("is the debounce when the last refresh was long ago", () => {
    expect(refreshDelayMs(100_000, 0)).toBe(DEBOUNCE_MS);
  });

  it("holds a refresh back until the minimum gap after the last one has passed", () => {
    expect(refreshDelayMs(1_000, 1_000)).toBe(MIN_REFRESH_GAP_MS);
    expect(refreshDelayMs(5_000, 1_000)).toBe(MIN_REFRESH_GAP_MS - 4_000);
    expect(refreshDelayMs(1_000 + MIN_REFRESH_GAP_MS - 100, 1_000)).toBe(DEBOUNCE_MS);
  });
});
