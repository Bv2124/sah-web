import { LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { navFor, roleLabel } from "@/lib/roles";
import { getCurrentUser } from "@/lib/session";
import { MobileNav } from "./mobile-nav";

/** The strip along the top: the menu button on narrow screens, who is signed in (role in words) and the sign-out button. */
export async function TopBar() {
  const user = await getCurrentUser();
  return (
    <div className="flex h-14 items-center gap-3 px-4 md:px-8">
      {user ? <MobileNav items={navFor(user.role)} /> : null}
      <div className="ml-auto flex items-center gap-4">
        {user ? (
          <>
            <div className="text-right leading-tight">
              <p className="text-sm font-medium">{user.name}</p>
              <p className="text-sm text-muted-foreground">{roleLabel(user.role)}</p>
            </div>
            {/* A plain form: signing out works even if the page's scripts haven't loaded. */}
            <form action="/api/session/logout" method="post">
              <Button type="submit" variant="outline" size="sm">
                <LogOut aria-hidden />
                Sign out
              </Button>
            </form>
          </>
        ) : null}
      </div>
    </div>
  );
}

export function TopBarSkeleton() {
  return (
    <div className="flex h-14 items-center justify-end px-4 md:px-8" aria-hidden>
      <Skeleton className="h-8 w-40" />
    </div>
  );
}
