"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { acquireLive } from "@/lib/socket";
import type { Notification } from "@/types/api";
import { isIdle, refreshDelayMs, shouldPoll } from "./refresh-policy";

/** How often the timer looks at whether a refresh is due (the intervals themselves are in refresh-policy.ts). */
const CHECK_MS = 15_000;
/** Pointer moves fire constantly; noting activity at most this often is plenty for a ten-minute idle rule. */
const ACTIVITY_THROTTLE_MS = 1_000;
const ACTIVITY_EVENTS = ["pointerdown", "pointermove", "keydown", "wheel", "touchstart"] as const;

/**
 * Keeps the open page fresh: a push (new notification, changed service) re-runs the page's server components, so
 * tables and details update without a manual reload; the timer is a safety net – every 5 minutes while the live
 * connection is up, every minute while it is down, and not at all in a hidden tab or after ten minutes without any
 * use. Refreshes are never closer than 10 seconds, so a burst of pushes costs one. Shows new notifications as a short
 * message. Renders nothing.
 */
export function LiveUpdates() {
  const router = useRouter();

  useEffect(() => {
    let debounce: ReturnType<typeof setTimeout> | undefined;
    let lastRefreshAt = Date.now();
    let lastActivityAt = Date.now();
    let lastActivityNoted = 0;

    /** A push arrived while the tab was hidden: refresh once when it is looked at again. */
    let missed = false;

    const refreshNow = () => {
      if (document.visibilityState !== "visible") {
        missed = true;
        return;
      }
      missed = false;
      lastRefreshAt = Date.now();
      router.refresh();
    };
    /** A refresh soon: bursts collapse into one, and it never follows another by less than the minimum gap. */
    const refreshSoon = () => {
      clearTimeout(debounce);
      debounce = setTimeout(refreshNow, refreshDelayMs(Date.now(), lastRefreshAt));
    };

    const onNotification = (notification: Notification) => {
      toast(notification.title, { description: notification.body });
      refreshSoon();
    };

    const live = acquireLive();
    live?.socket.on("notification:new", onNotification);
    live?.socket.on("service:updated", refreshSoon);
    // Staff only: a pause, cancel or co-technician request was raised or answered (the requests queue, a service page).
    live?.socket.on("request:updated", refreshSoon);

    const connected = () => live?.socket.connected ?? false;
    const state = () => ({
      now: Date.now(),
      lastRefreshAt,
      lastActivityAt,
      connected: connected(),
      visible: document.visibilityState === "visible",
    });

    const poll = setInterval(() => {
      if (shouldPoll(state())) refreshSoon();
    }, CHECK_MS);

    // Back after a break (or back on the tab, or the connection came back): catch up if the data is older than it should be.
    const noteActivity = () => {
      const now = Date.now();
      if (now - lastActivityNoted < ACTIVITY_THROTTLE_MS) return;
      lastActivityNoted = now;
      const wasIdle = isIdle({ now, lastActivityAt });
      lastActivityAt = now;
      if (wasIdle && shouldPoll({ ...state(), now })) refreshSoon();
    };
    const onVisibility = () => {
      if (document.visibilityState === "visible" && (missed || shouldPoll(state()))) refreshSoon();
    };
    for (const name of ACTIVITY_EVENTS) window.addEventListener(name, noteActivity, { passive: true });
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      clearTimeout(debounce);
      clearInterval(poll);
      for (const name of ACTIVITY_EVENTS) window.removeEventListener(name, noteActivity);
      document.removeEventListener("visibilitychange", onVisibility);
      live?.socket.off("notification:new", onNotification);
      live?.socket.off("service:updated", refreshSoon);
      live?.socket.off("request:updated", refreshSoon);
      live?.release();
    };
  }, [router]);

  return null;
}
