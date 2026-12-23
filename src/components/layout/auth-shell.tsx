import type { ReactNode } from "react";
import { Illustration } from "@/components/brand/illustration";
import { BrandMark } from "./brand-mark";

/**
 * The look every page you see before signing in shares (sign in, forgot password, new password): a welcome side with the
 * house and the slogan (wide screens only – decoration), and the page itself in a centred column under the logo.
 */
export function AuthShell({ children }: { children: ReactNode }) {
  return (
    <main className="grid min-h-dvh lg:grid-cols-2">
      <div className="hidden flex-col items-center justify-center gap-8 bg-secondary p-12 lg:flex">
        <Illustration name="house" size={380} />
        <div className="max-w-sm space-y-2 text-center">
          <p className="font-serif text-3xl font-semibold">Care you can count on</p>
          <p className="text-muted-foreground">Book, assign, carry out, check and pay for household and elder-care services – all in one place.</p>
        </div>
      </div>
      <div className="flex items-center justify-center p-4 sm:p-8">
        <div className="w-full max-w-sm space-y-6">
          <div className="flex justify-center">
            <BrandMark tagline className="text-4xl" />
          </div>
          {children}
        </div>
      </div>
    </main>
  );
}
