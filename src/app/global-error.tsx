"use client";

import { useEffect } from "react";
import { Illustration } from "@/components/brand/illustration";

/**
 * The last safety net: something failed in the root layout itself, so the page's usual look (styles, menu, the
 * portal's own error page) isn't available. It brings its own document and plain inline styles in the brand colours
 * (ink #34503F on paper #F3EFE3), and offers a retry. In production the real message is hidden from the browser; the
 * details are in the server log.
 */
export default function GlobalError({
  error,
  retry,
  reset,
}: {
  error: unknown;
  /** Re-fetches and re-renders (Next.js 16). `reset` is the older way to clear the error; one of them is always given. */
  retry?: () => void;
  reset?: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <html lang="en">
      <body
        style={{
          margin: 0,
          minHeight: "100dvh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          padding: "1.5rem",
          background: "#F3EFE3",
          color: "#34503F",
          fontFamily: 'ui-sans-serif, system-ui, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif',
          textAlign: "center",
        }}
      >
        <main style={{ maxWidth: "28rem" }}>
          <Illustration name="toolbox" size={220} />
          <h1 style={{ fontSize: "1.5rem", margin: "0.5rem 0", fontFamily: 'ui-serif, Georgia, "Times New Roman", serif' }}>
            Something went wrong on our end
          </h1>
          <p style={{ margin: "0 0 1.5rem", lineHeight: 1.5 }}>
            We’re looking into it. Please try again – if it keeps happening, tell the S@H team.
          </p>
          <button
            type="button"
            onClick={() => (retry ?? reset)?.()}
            style={{
              background: "#34503F",
              color: "#F3EFE3",
              border: 0,
              borderRadius: "0.5rem",
              padding: "0.75rem 1.5rem",
              fontSize: "1rem",
              cursor: "pointer",
            }}
          >
            Try again
          </button>
        </main>
      </body>
    </html>
  );
}
