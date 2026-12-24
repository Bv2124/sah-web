import type { NextConfig } from "next";
import { securityHeaders } from "./src/lib/security-headers.ts";

/** Headers every response carries: HSTS, the Content-Security-Policy (src/lib/security-headers.ts) and the basics. */
const headers = securityHeaders({
  socketUrl: process.env.NEXT_PUBLIC_SOCKET_URL,
  tileUrl: process.env.NEXT_PUBLIC_TILE_URL,
  isDev: process.env.NODE_ENV !== "production",
});

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  poweredByHeader: false,
  // `BUILD_STANDALONE=true npm run build` produces a self-contained server (.next/standalone) for containers.
  output: process.env.BUILD_STANDALONE === "true" ? "standalone" : undefined,
  async headers() {
    return [
      { source: "/:path*", headers },
      // The loading animations never change under the same name (rename them if they do).
      { source: "/loaders/:file*", headers: [{ key: "Cache-Control", value: "public, max-age=604800" }] },
    ];
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
