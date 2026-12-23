import Link from "next/link";
import { Illustration } from "@/components/brand/illustration";
import { BrandMark } from "@/components/layout/brand-mark";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-6 p-6 text-center">
      <BrandMark className="text-3xl" />
      <Illustration name="house" size={240} />
      <div className="space-y-2">
        <h1 className="font-serif text-2xl font-semibold">Page or service not found</h1>
        <p className="max-w-sm text-muted-foreground">We couldn&apos;t find what you were looking for. It may have moved, or you may not have access to it.</p>
      </div>
      <Button asChild size="lg">
        <Link href="/">Go to my home page</Link>
      </Button>
    </main>
  );
}
