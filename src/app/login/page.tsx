import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { BrandMark } from "@/components/layout/brand-mark";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { loginNotice } from "@/lib/auth/notices";
import { safeNextPath } from "@/lib/auth/safe-redirect";
import { homePathFor } from "@/lib/roles";
import { getCurrentUser } from "@/lib/session";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Sign in" };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);

export default function LoginPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <main className="flex min-h-dvh items-center justify-center p-4">
      <div className="w-full max-w-sm space-y-6">
        <div className="flex justify-center">
          <BrandMark className="text-2xl" />
        </div>
        <Card>
          <CardHeader>
            <CardTitle>
              <h1 className="text-lg">Sign in</h1>
            </CardTitle>
            <CardDescription>Use the email and password for your S@H account.</CardDescription>
          </CardHeader>
          <CardContent>
            <Suspense fallback={<FormSkeleton />}>
              <SignIn searchParams={searchParams} />
            </Suspense>
          </CardContent>
        </Card>
      </div>
    </main>
  );
}

async function SignIn({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const next = safeNextPath(first(params.next), "");

  // Already signed in: go on. If the API can't be reached, show the form with the reason instead of an error page.
  const lookup = await getCurrentUser().then(
    (user) => ({ user, unreachable: false }),
    () => ({ user: null, unreachable: true }),
  );
  if (lookup.user) redirect(safeNextPath(next, homePathFor(lookup.user.role)));

  const notice = loginNotice(lookup.unreachable ? "unavailable" : first(params.reason));
  return <LoginForm next={next || undefined} notice={notice} />;
}

function FormSkeleton() {
  return (
    <div className="space-y-5" aria-hidden>
      <Skeleton className="h-9 w-full" />
      <Skeleton className="h-9 w-full" />
      <Skeleton className="h-10 w-full" />
    </div>
  );
}
