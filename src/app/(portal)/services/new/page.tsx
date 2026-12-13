import type { Metadata } from "next";
import { unstable_rethrow } from "next/navigation";
import { PageHeader } from "@/components/common/page-header";
import type { ClientOption } from "@/features/services/components/client-picker";
import { ServiceForm } from "@/features/services/components/service-form";
import { apiGet } from "@/lib/api";
import { getMeta } from "@/lib/meta";
import { firstParam } from "@/lib/query-params";
import { requireStaff } from "@/lib/session";
import type { UserItem } from "@/types/api";

export const metadata: Metadata = { title: "New service" };

export default async function NewServicePage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireStaff();
  const meta = await getMeta();
  const initialClient = await clientFromAddress(firstParam((await searchParams)["client"]));

  return (
    <>
      <PageHeader
        title="New service"
        description="Book a visit for a client. It appears in their app straight away; assign a technician from the service’s page."
      />
      <ServiceForm
        meta={{
          serviceTypes: meta.serviceTypes,
          priorities: meta.priorities,
          paymentModes: meta.paymentModes,
          regions: meta.regions,
          bookingWindow: meta.bookingWindow,
        }}
        initialClient={initialClient}
      />
    </>
  );
}

/** "Book a service" on a client's profile opens this page with ?client=<id>. Anyone else (or an unknown id) is ignored. */
async function clientFromAddress(id: string | undefined): Promise<ClientOption | null> {
  if (!id || id.length > 64) return null;
  try {
    const user = await apiGet<UserItem>(`/users/${encodeURIComponent(id)}`);
    return user.role === "CLIENT" && user.isActive ? { id: user.id, name: user.name, email: user.email, phone: user.phone } : null;
  } catch (error) {
    unstable_rethrow(error);
    return null; // the picker simply starts empty
  }
}
