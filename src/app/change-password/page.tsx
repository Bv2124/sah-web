import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { SahLoader } from "@/components/common/sah-loader";
import { AuthShell } from "@/components/layout/auth-shell";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { loginUrl } from "@/lib/auth/urls";
import { homePathFor } from "@/lib/roles";
import { getCurrentUser } from "@/lib/session";
import { ChangePasswordForm } from "./change-password-form";

export const metadata: Metadata = { title: "Choose your own password" };

/** Where someone on a temporary password is held until they choose their own. Deliberately outside the portal frame. */
export default function ChangePasswordPage() {
  return (
    <AuthShell>
      <Card className="shadow-md">
        <CardHeader>
          <CardTitle>
            <h1 className="font-serif text-xl">Choose your own password</h1>
          </CardTitle>
          <CardDescription>You signed in with a temporary one. At least 8 characters, with a letter and a number.</CardDescription>
        </CardHeader>
        <CardContent>
          <Suspense fallback={<SahLoader variant="login" size={88} label="Getting the page ready…" className="min-h-60" />}>
            <Form />
          </Suspense>
        </CardContent>
      </Card>
    </AuthShell>
  );
}

async function Form() {
  const user = await getCurrentUser();
  if (!user) redirect(loginUrl({ next: "/change-password" }));
  if (!user.mustChangePassword) redirect(homePathFor(user.role));
  return (
    <div className="space-y-4">
      <ChangePasswordForm home={homePathFor(user.role)} />
      <form action="/api/session/logout" method="post">
        <Button type="submit" variant="outline" size="lg" className="w-full">
          Sign out
        </Button>
      </form>
    </div>
  );
}
