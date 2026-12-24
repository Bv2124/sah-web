import Form from "next/form";
import Link from "next/link";
import { NativeSelect } from "@/components/common/native-select";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { PeopleQuery } from "@/features/people/query";
import { SETTINGS_PATH, settingsHref } from "../query";

/**
 * Search and the account filter for the coordinators list. The same names as the People page's filters (q, status),
 * so the people download reads them with the People page's own parser.
 */
export function CoordinatorFilters({ query }: { query: PeopleQuery }) {
  const filtered = Boolean(query.q || query.status !== "all");
  return (
    <Form key={JSON.stringify(query)} action={SETTINGS_PATH} role="search" className="mb-4 flex flex-wrap items-end gap-3">
      <input type="hidden" name="tab" value="coordinators" />
      <div className="min-w-56 flex-1 space-y-1.5 sm:max-w-sm">
        <Label htmlFor="coordinators-q">Search</Label>
        <Input id="coordinators-q" name="q" type="search" defaultValue={query.q ?? ""} placeholder="Name, email or phone number" maxLength={80} />
      </div>
      <div className="w-44 space-y-1.5">
        <Label htmlFor="coordinators-status">Account</Label>
        <NativeSelect id="coordinators-status" name="status" defaultValue={query.status}>
          <option value="all">Active and turned off</option>
          <option value="active">Active only</option>
          <option value="off">Turned off only</option>
        </NativeSelect>
      </div>
      <Button type="submit">Search</Button>
      {filtered ? (
        <Button asChild variant="ghost">
          <Link href={settingsHref("coordinators")}>Clear</Link>
        </Button>
      ) : null}
    </Form>
  );
}
