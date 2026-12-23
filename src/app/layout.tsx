import type { Metadata, Viewport } from "next";
import { WorkOverlay } from "@/components/common/work-overlay";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "S@H Portal", template: "%s · S@H Portal" },
  description: "Service at Home – manage services, people, training and payments.",
  // The portal is for the S@H team; keep it out of search results.
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  themeColor: "#34503f",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <TooltipProvider>{children}</TooltipProvider>
        <WorkOverlay />
        <Toaster position="top-right" richColors closeButton />
      </body>
    </html>
  );
}
