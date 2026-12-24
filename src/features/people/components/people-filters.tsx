import Form from "next/form";
import Link from "next/link";
import { NativeSelect } from "@/components/common/native-select";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { withParams } from "@/lib/url";
import type { PeopleQuery } from "../query";

/**
 * Search and filters for the people list. A plain GET form: the choices go into the address (so they survive a reload
 * and can be shared) and it works before any JavaScript has loaded. Searching starts again from the first page.
 */
export function PeopleFilters({ query, regions }: { query: PeopleQuery; regions: { id: string; name: string }[] }) {
  const filtered = Boolean(query.q || query.region || query.status !== "all");
  return (
    <Form key={JSON.stringify(query)} action="/people" role="search" className="mb-4 flex flex-wrap items-end gap-3">
      <input type="hidden" name="tab" value={query.tab} />
      <div className="min-w-56 flex-1 space-y-1.5 sm:max-w-sm">
        <Label htmlFor="people-q">Search</Label>
        <Input id="people-q" name="q" type="search" defaultValue={query.q ?? ""} placeholder="Name, email or phone number" maxLength={80} />
      </div>
      <div className="w-44 space-y-1.5">
        <Label htmlFor="people-region">Region</Label>
        <NativeSelect id="people-region" name="region" defaultValue={query.region ?? ""}>
          <option value="">All regions</option>
          {regions.map((region) => (
            <option key={region.id} value={region.id}>
              {region.name}
            </option>
          ))}
        </NativeSelect>
      </div>
      <div className="w-44 space-y-1.5">
        <Label htmlFor="people-status">Account</Label>
        <NativeSelect id="people-status" name="status" defaultValue={query.status}>
          <option value="all">Active and turned off</option>
          <option value="active">Active only</option>
          <option value="off">Turned off only</option>
        </NativeSelect>
      </div>
      <Button type="submit">Search</Button>
      {filtered ? (
        <Button asChild variant="ghost">
          <Link href={withParams("/people", { tab: query.tab })}>Clear</Link>
        </Button>
      ) : null}
    </Form>
  );
}
