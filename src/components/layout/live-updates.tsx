"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { acquireLive } from "@/lib/socket";
import type { Notification } from "@/types/api";

/** How often a visible page re-reads its data even if no push arrived (pushes are best-effort; staff get no `service:updated`). */
const POLL_MS = 60_000;
/** Several pushes in a burst cause one refresh. */
const DEBOUNCE_MS = 500;

/**
 * Keeps the open page fresh: a push (new notification, changed service) or the timer re-runs the page's server
 * components, so tables and details update without a manual reload. Shows new notifications as a short message.
 * Renders nothing.
 */
export function LiveUpdates() {
  const router = useRouter();

  useEffect(() => {
    let debounce: ReturnType<typeof setTimeout> | undefined;
    const refreshSoon = () => {
      clearTimeout(debounce);
      debounce = setTimeout(() => router.refresh(), DEBOUNCE_MS);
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

    const poll = setInterval(() => {
      if (document.visibilityState === "visible") router.refresh();
    }, POLL_MS);

    return () => {
      clearTimeout(debounce);
      clearInterval(poll);
      live?.socket.off("notification:new", onNotification);
      live?.socket.off("service:updated", refreshSoon);
      live?.socket.off("request:updated", refreshSoon);
      live?.release();
    };
  }, [router]);

  return null;
}
