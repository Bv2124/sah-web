import { Suspense, type ReactNode } from "react";
import { redirect } from "next/navigation";
import { homePathFor } from "@/lib/roles";
import { requireUser } from "@/lib/session";

// "/" has nothing of its own: it sends each person to their home page (the proxy has already turned away visitors).
export default function Home() {
  return (
    <Suspense fallback={null}>
      <GoHome />
    </Suspense>
  );
}

async function GoHome(): Promise<ReactNode> {
  const user = await requireUser();
  redirect(homePathFor(user.role));
}
