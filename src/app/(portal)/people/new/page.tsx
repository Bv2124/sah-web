import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/common/page-header";
import { Button } from "@/components/ui/button";
import { OnboardForm } from "@/features/people/components/onboard-form";
import { getMeta } from "@/lib/meta";
import { isAdmin } from "@/lib/roles";
import { requireStaff } from "@/lib/session";

export const metadata: Metadata = { title: "Add a person" };

export default async function NewPersonPage() {
  const viewer = await requireStaff();
  const meta = await getMeta();
  return (
    <>
      <PageHeader
        title="Add a person"
        description="New trainees start here. They become technicians once they've finished their training and their first co-technician services."
        actions={
          <Button asChild variant="outline">
            <Link href="/people?tab=trainees">Back to people</Link>
          </Button>
        }
      />
      <OnboardForm regions={meta.regions} canAddCoordinator={isAdmin(viewer.role)} />
    </>
  );
}
