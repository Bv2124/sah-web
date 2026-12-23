import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthShell } from "@/components/layout/auth-shell";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { SahLoader } from "@/components/common/sah-loader";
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
    <AuthShell>
      <Card className="shadow-md">
        <CardHeader>
          <CardTitle>
            <h1 className="font-serif text-xl">Sign in to the portal</h1>
          </CardTitle>
          <CardDescription>Use the email and password for your S@H account.</CardDescription>
        </CardHeader>
        <CardContent>
          <Suspense fallback={<FormSkeleton />}>
            <SignIn searchParams={searchParams} />
          </Suspense>
        </CardContent>
      </Card>
    </AuthShell>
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
  return <SahLoader variant="login" size={88} label="Getting the sign-in ready…" className="min-h-60" />;
}
