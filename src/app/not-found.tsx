import Link from "next/link";
import { BrandMark } from "@/components/layout/brand-mark";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-6 p-6 text-center">
      <BrandMark className="text-2xl" />
      <div className="space-y-2">
        <h1 className="text-2xl font-semibold">We can&apos;t find that page</h1>
        <p className="text-muted-foreground">It may have moved, or you may not have access to it.</p>
      </div>
      <Button asChild>
        <Link href="/">Go to my home page</Link>
      </Button>
    </main>
  );
}
