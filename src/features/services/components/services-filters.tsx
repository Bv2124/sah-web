import Link from "next/link";
import { unstable_rethrow } from "next/navigation";
import { NativeSelect } from "@/components/common/native-select";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { apiGet } from "@/lib/api";
import { withParams } from "@/lib/url";
import type { Page, UserItem } from "@/types/api";
import { isFiltered, type ServicesQuery } from "../query";

/** More than any demo or small agency has; beyond it, filter by technician from their profile page instead. */
const PEOPLE_LIMIT = 100;

type Person = Pick<UserItem, "id" | "name" | "isActive">;

/** Technicians and trainees for the "Technician" filter. If they can't be loaded the filter still works from the address. */
async function loadPeople(): Promise<{ technicians: Person[]; trainees: Person[] }> {
  const ask = (role: "TECHNICIAN" | "TRAINEE") => apiGet<Page<UserItem>>("/users", { role, limit: PEOPLE_LIMIT });
  const [technicians, trainees] = await Promise.allSettled([ask("TECHNICIAN"), ask("TRAINEE")]);
  const people = (result: PromiseSettledResult<Page<UserItem>>) => {
    if (result.status === "fulfilled") return result.value.items.map(({ id, name, isActive }) => ({ id, name, isActive }));
    unstable_rethrow(result.reason); // a trip to the sign-in page must still happen
    return [];
  };
  return { technicians: people(technicians), trainees: people(trainees) };
}

/**
 * Search and filters for the services table. A plain GET form: the choices go into the address (so they survive a
 * reload and can be shared) and it works before any JavaScript has loaded. Searching starts again from the first page.
 */
export async function ServicesFilters({ query, regions }: { query: ServicesQuery; regions: { id: string; name: string }[] }) {
  const { technicians, trainees } = await loadPeople();
  const known = [...technicians, ...trainees].some((person) => person.id === query.technician);
  const option = (person: Person) => (
    <option key={person.id} value={person.id}>
      {person.name}
      {person.isActive ? "" : " (turned off)"}
    </option>
  );

  return (
    <form action="/services" method="get" role="search" className="mb-4 flex flex-wrap items-end gap-3">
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
        <NativeSelect id="services-technician" name="technician" defaultValue={query.technician ?? ""}>
          <option value="">Anyone</option>
          {query.technician && !known ? <option value={query.technician}>The chosen person</option> : null}
          {technicians.length > 0 ? <optgroup label="Technicians">{technicians.map(option)}</optgroup> : null}
          {trainees.length > 0 ? <optgroup label="Trainees">{trainees.map(option)}</optgroup> : null}
        </NativeSelect>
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
    </form>
  );
}
