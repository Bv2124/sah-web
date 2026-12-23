import { Suspense } from "react";
import type { Metadata } from "next";
import { SahLoader } from "@/components/common/sah-loader";
import { AuthShell } from "@/components/layout/auth-shell";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ResetPasswordForm } from "./reset-password-form";

export const metadata: Metadata = {
  title: "Choose a new password",
  // The address carries a one-time token: keep it out of what other sites learn about the visitor.
  referrer: "no-referrer",
};

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default function ResetPasswordPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <AuthShell>
      <Card className="shadow-md">
        <CardHeader>
          <CardTitle>
            <h1 className="font-serif text-xl">Choose a new password</h1>
          </CardTitle>
          <CardDescription>At least 8 characters, with a letter and a number.</CardDescription>
        </CardHeader>
        <CardContent>
          <Suspense fallback={<SahLoader variant="login" size={88} label="Getting the page ready…" className="min-h-60" />}>
            <Form searchParams={searchParams} />
          </Suspense>
        </CardContent>
      </Card>
    </AuthShell>
  );
}

async function Form({ searchParams }: { searchParams: SearchParams }) {
  const raw = (await searchParams).token;
  const token = (Array.isArray(raw) ? raw[0] : raw)?.trim() ?? "";
  return <ResetPasswordForm token={token} />;
}
