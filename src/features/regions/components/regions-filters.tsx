import Form from "next/form";
import Link from "next/link";
import { NativeSelect } from "@/components/common/native-select";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { REGION_SHOWS, isFiltered, type RegionsQuery } from "../query";

/** Search and the on/off filter for the regions list. A plain GET form, so the choice lives in the address. */
export function RegionsFilters({ query, path }: { query: RegionsQuery; path: string }) {
  return (
    <Form key={JSON.stringify(query)} action={path} role="search" className="mb-4 flex flex-wrap items-end gap-3">
      <div className="min-w-56 flex-1 space-y-1.5 sm:max-w-sm">
        <Label htmlFor="regions-q">Search</Label>
        <Input id="regions-q" name="q" type="search" defaultValue={query.q ?? ""} placeholder="Part of a region's name" maxLength={60} />
      </div>
      <div className="w-52 space-y-1.5">
        <Label htmlFor="regions-show">Status</Label>
        <NativeSelect id="regions-show" name="show" defaultValue={query.show}>
          {REGION_SHOWS.map((option) => (
            <option key={option.key} value={option.key}>
              {option.label}
            </option>
          ))}
        </NativeSelect>
      </div>
      <Button type="submit">Search</Button>
      {isFiltered(query) ? (
        <Button asChild variant="ghost">
          <Link href={path}>Clear</Link>
        </Button>
      ) : null}
    </Form>
  );
}
