import { navFor } from "@/lib/roles";
import { getCurrentUser } from "@/lib/session";
import { BrandMark } from "./brand-mark";
import { NavLinks } from "./nav-links";

/** The menu down the left side (from the medium breakpoint up). What it lists depends on the person's role. */
export async function Sidebar() {
  const user = await getCurrentUser();
  return (
    <>
      <div className="px-5 py-5">
        <BrandMark tone="paper" />
      </div>
      <div className="flex-1 px-3">{user ? <NavLinks items={navFor(user.role)} /> : null}</div>
    </>
  );
}

export function SidebarSkeleton() {
  return (
    <div className="px-5 py-5" aria-hidden>
      <BrandMark tone="paper" />
    </div>
  );
}
