// When the open page re-reads its data (components/layout/live-updates.tsx). Pure, so the rules are tested without a browser.
//
// Every refresh re-runs the page's server components – on the dashboard that is a set of heavy reports – so it must not
// happen more often than it helps: pushes already tell the page when something changed, and nobody is looking at a
// tab they walked away from.

/** While the live connection is up, a push says when something changed; the timer is only a safety net. */
export const POLL_CONNECTED_MS = 5 * 60_000;
/** Without the live connection nothing else tells the page, so it asks itself more often. */
export const POLL_DISCONNECTED_MS = 60_000;
/** No pointer, key or touch for this long: the person has walked away, so the timer stops until they are back. */
export const IDLE_AFTER_MS = 10 * 60_000;
/** Two refreshes are never closer than this, however many pushes arrive in a burst. */
export const MIN_REFRESH_GAP_MS = 10_000;
/** Several pushes in a burst wait this long for the last one, then cause one refresh. */
export const DEBOUNCE_MS = 500;

export interface PollState {
  now: number;
  /** When the page last re-read its data (or was opened). */
  lastRefreshAt: number;
  /** When the person last used the page. */
  lastActivityAt: number;
  connected: boolean;
  visible: boolean;
}

export const pollIntervalMs = (connected: boolean): number => (connected ? POLL_CONNECTED_MS : POLL_DISCONNECTED_MS);

export const isIdle = ({ now, lastActivityAt }: Pick<PollState, "now" | "lastActivityAt">): boolean => now - lastActivityAt >= IDLE_AFTER_MS;

/** Whether the timer should refresh now: the tab is visible, the person is around, and the data is older than the interval. */
export function shouldPoll(state: PollState): boolean {
  if (!state.visible || isIdle(state)) return false;
  return state.now - state.lastRefreshAt >= pollIntervalMs(state.connected);
}

/** How long to wait before a requested refresh may run: the debounce, but never inside the minimum gap after the last one. */
export function refreshDelayMs(now: number, lastRefreshAt: number): number {
  return Math.max(DEBOUNCE_MS, lastRefreshAt + MIN_REFRESH_GAP_MS - now);
}
