"use client";

import { useEffect } from "react";
import { ErrorState } from "@/components/common/error-state";
import { Button } from "@/components/ui/button";

/**
 * A page failed to load (most often: the API can't be reached). In production Next.js hides the real message from
 * the browser, so this speaks in general terms and offers a retry; the details are in the server log.
 */
export default function PortalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <ErrorState
      title="Something went wrong on our end"
      message="Something went wrong while loading this page. Please try again – if it keeps happening, tell the S@H team."
      action={<Button onClick={reset}>Try again</Button>}
    />
  );
}
