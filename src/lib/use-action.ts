"use client";

import { useCallback, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { failed, TRY_AGAIN, type ActionResult } from "./action";

interface RunOptions {
  /** A short confirmation shown as a toast when it worked. */
  success?: string;
  /** Re-read the page's data afterwards (default). Turn off when the caller navigates away itself. */
  refresh?: boolean;
}

/**
 * Calls a server action from a form or button: tracks "working…", shows the confirmation, refreshes the page's data,
 * and turns a failed call (connection dropped, or the session renewed itself in the background) into a result the
 * caller shows – never an exception. It does NOT repeat the call: if the first try did reach the server, repeating
 * could save something twice.
 */
export function useAction() {
  const router = useRouter();
  const [pending, setPending] = useState(false);

  const run = useCallback(
    async <T>(call: () => Promise<ActionResult<T>>, options: RunOptions = {}): Promise<ActionResult<T>> => {
      setPending(true);
      try {
        const result = await call();
        if (result.ok) {
          if (options.success) toast.success(options.success);
          if (options.refresh !== false) router.refresh();
        }
        return result;
      } catch {
        return failed("REQUEST_FAILED", TRY_AGAIN);
      } finally {
        setPending(false);
      }
    },
    [router],
  );

  return { run, pending };
}
