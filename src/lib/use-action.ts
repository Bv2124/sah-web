"use client";

import { useCallback, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import type { ActionResult } from "./action";
import { runWithRenewal } from "./action-retry";
import { beginWork, endWork } from "./pending-work";

interface RunOptions {
  /** A short confirmation shown as a toast when it worked. */
  success?: string;
  /** Re-read the page's data afterwards (default). Turn off when the caller navigates away itself. */
  refresh?: boolean;
}

/**
 * Calls a server action from a form or button: tracks "working…", shows the confirmation, refreshes the page's data,
 * and turns a failed call (connection dropped, or the session renewed itself in the background) into a result the
 * caller shows – never an exception. It does NOT repeat a call that may have reached the server (repeating could save
 * something twice) – with one exception: an action the proxy turned away because the sign-in had run out never ran, so the
 * session is renewed and it is sent once more (action-retry.ts).
 */
export function useAction() {
  const router = useRouter();
  const [pending, setPending] = useState(false);

  const run = useCallback(
    async <T>(call: () => Promise<ActionResult<T>>, options: RunOptions = {}): Promise<ActionResult<T>> => {
      setPending(true);
      beginWork(); // the page-wide loader (components/common/work-overlay.tsx)
      try {
        const result = await runWithRenewal(call);
        if (result.ok) {
          if (options.success) toast.success(options.success);
          if (options.refresh !== false) router.refresh();
        }
        return result;
      } finally {
        endWork();
        setPending(false);
      }
    },
    [router],
  );

  return { run, pending };
}
