import Form from "next/form";
import Link from "next/link";
import { unstable_rethrow } from "next/navigation";
import { NativeSelect } from "@/components/common/native-select";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { apiGet } from "@/lib/api";
import { withParams } from "@/lib/url";
import type { UserItem } from "@/types/api";
import { isFiltered, type ServicesQuery } from "../query";
import { PersonFilter } from "./person-filter";

/** The name of the person already chosen in the address (for the technician filter). If it can't be read the filter still works from the address. */
async function chosenPerson(id: string | undefined): Promise<{ id: string; name: string } | null> {
  if (!id) return null;
  try {
    const person = await apiGet<Pick<UserItem, "id" | "name">>(`/users/${encodeURIComponent(id)}`);
    return { id: person.id, name: person.name };
  } catch (error) {
    unstable_rethrow(error); // a trip to the sign-in page must still happen
    return { id, name: "The chosen person" };
  }
}

/**
 * Search and filters for the services table. A plain GET form: the choices go into the address (so they survive a
 * reload and can be shared) and it works before any JavaScript has loaded. Searching starts again from the first page.
 */
export async function ServicesFilters({ query, regions }: { query: ServicesQuery; regions: { id: string; name: string }[] }) {
  const technician = await chosenPerson(query.technician);

  return (
    <Form key={JSON.stringify(query)} action="/services" role="search" className="mb-4 flex flex-wrap items-end gap-3">
      {query.tab !== "upcoming" ? <input type="hidden" name="tab" value={query.tab} /> : null}
      <div className="min-w-56 flex-1 space-y-1.5 sm:max-w-xs">
        <Label htmlFor="services-q">Search</Label>
        <Input id="services-q" name="q" type="search" defaultValue={query.q ?? ""} placeholder="Code (SAH-000012) or client name" maxLength={80} />
      </div>
      <div className="w-40 space-y-1.5">
        <Label htmlFor="services-region">Region</Label>
        <NativeSelect id="services-region" name="region" defaultValue={query.region ?? ""}>
          <option value="">All regions</option>
          {regions.map((region) => (
            <option key={region.id} value={region.id}>
              {region.name}
            </option>
          ))}
        </NativeSelect>
      </div>
      <div className="w-48 space-y-1.5">
        <Label htmlFor="services-technician">Technician</Label>
        <PersonFilter name="technician" inputId="services-technician" initial={technician} />
      </div>
      <div className="w-40 space-y-1.5">
        <Label htmlFor="services-sample">Kind</Label>
        <NativeSelect id="services-sample" name="sample" defaultValue={query.sample}>
          <option value="all">All services</option>
          <option value="regular">Regular only</option>
          <option value="sample">Sample only</option>
        </NativeSelect>
      </div>
      <div className="w-40 space-y-1.5">
        <Label htmlFor="services-from">From</Label>
        <Input id="services-from" name="from" type="date" defaultValue={query.from ?? ""} />
      </div>
      <div className="w-40 space-y-1.5">
        <Label htmlFor="services-to">To</Label>
        <Input id="services-to" name="to" type="date" defaultValue={query.to ?? ""} />
      </div>
      <Button type="submit">Search</Button>
      {isFiltered(query) ? (
        <Button asChild variant="ghost">
          <Link href={withParams("/services", { tab: query.tab === "upcoming" ? null : query.tab })}>Clear</Link>
        </Button>
      ) : null}
    </Form>
  );
}
