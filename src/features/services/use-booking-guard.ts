"use client";

import { useCallback, useRef, useState } from "react";
import { newClientActionId } from "./idempotency";

/**
 * The booking form's protection against booking twice: one key for the form, kept for every retry until the booking
 * succeeds (`keyForBooking`), and a lock once it has (`booked`) so a second click, while the page is on its way to
 * the new service, does nothing. The key is made on the first booking, in a handler – never while rendering.
 */
export function useBookingGuard() {
  const key = useRef<string | null>(null);
  const done = useRef(false);
  const [booked, setBooked] = useState(false);

  const keyForBooking = useCallback((): string => {
    key.current ??= newClientActionId();
    return key.current;
  }, []);
  const isLocked = useCallback((): boolean => done.current, []);
  const markBooked = useCallback((): void => {
    done.current = true;
    setBooked(true);
  }, []);

  /** Ready for the next booking: a new key and no lock. */
  const startAgain = useCallback((): void => {
    key.current = null;
    done.current = false;
    setBooked(false);
  }, []);

  return { keyForBooking, isLocked, markBooked, booked, startAgain };
}
