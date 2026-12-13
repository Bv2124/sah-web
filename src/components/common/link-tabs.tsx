import Link from "next/link";
import { cn } from "@/lib/utils";

export interface LinkTab {
  label: string;
  href: string;
  current: boolean;
}

/** Tabs that are plain links (the choice lives in the address, so it survives a reload and can be shared). */
export function LinkTabs({ tabs, label }: { tabs: LinkTab[]; label: string }) {
  return (
    <nav aria-label={label} className="mb-4 inline-flex max-w-full flex-wrap gap-0.5 rounded-lg bg-muted p-1">
      {tabs.map((tab) => (
        <Link
          key={tab.label}
          href={tab.href}
          aria-current={tab.current ? "page" : undefined}
          className={cn(
            "rounded-md px-4 py-1.5 text-sm font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring",
            tab.current ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground",
          )}
        >
          {tab.label}
        </Link>
      ))}
    </nav>
  );
}
