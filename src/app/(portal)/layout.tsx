import { Suspense } from "react";
import { LiveUpdates } from "@/components/layout/live-updates";
import { Sidebar, SidebarSkeleton } from "@/components/layout/sidebar";
import { TopBar, TopBarSkeleton } from "@/components/layout/top-bar";

/**
 * The frame around every signed-in page: menu on the left (a slide-out panel on narrow screens), who is signed in
 * along the top. The frame itself is static; the parts that need the person stream in behind small placeholders, and
 * the page (`children`) has its own placeholder in loading.tsx. Each page still checks who may see it – this layout
 * is only the frame, never the lock.
 */
export default function PortalLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-md focus:bg-primary focus:px-3 focus:py-2 focus:text-primary-foreground"
      >
        Skip to the page content
      </a>

      <aside className="sticky top-0 hidden h-dvh w-60 shrink-0 flex-col bg-sidebar text-sidebar-foreground md:flex">
        <Suspense fallback={<SidebarSkeleton />}>
          <Sidebar />
        </Suspense>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-10 border-b bg-background/95 backdrop-blur">
          <Suspense fallback={<TopBarSkeleton />}>
            <TopBar />
          </Suspense>
        </header>
        <main id="main" className="flex-1 p-4 md:p-8">
          {children}
        </main>
      </div>

      <LiveUpdates />
    </div>
  );
}
