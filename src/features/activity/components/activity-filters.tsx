import Form from "next/form";
import Link from "next/link";
import { NativeSelect } from "@/components/common/native-select";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { Meta } from "@/types/api";
import { isFiltered, type ActivityQuery } from "../query";

/**
 * Filters for the activity log. A plain GET form, so the choices live in the address. A person or a record chosen by
 * following a link has no box here; it rides along in hidden fields until it is dropped.
 */
export function ActivityFilters({ query, meta }: { query: ActivityQuery; meta: Pick<Meta, "auditActions" | "auditEntityTypes"> }) {
  return (
    <Form key={JSON.stringify(query)} action="/activity" role="search" className="mb-4 flex flex-wrap items-end gap-3">
      {query.actorId ? <input type="hidden" name="actorId" value={query.actorId} /> : null}
      {query.entityId ? <input type="hidden" name="entityId" value={query.entityId} /> : null}
      <div className="w-64 space-y-1.5">
        <Label htmlFor="activity-action">What happened</Label>
        <NativeSelect id="activity-action" name="action" defaultValue={query.action ?? ""}>
          <option value="">Anything</option>
          {meta.auditActions.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </NativeSelect>
      </div>
      <div className="w-52 space-y-1.5">
        <Label htmlFor="activity-area">Area</Label>
        <NativeSelect id="activity-area" name="entityType" defaultValue={query.entityType ?? ""}>
          <option value="">Every area</option>
          {meta.auditEntityTypes.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </NativeSelect>
      </div>
      <div className="w-40 space-y-1.5">
        <Label htmlFor="activity-from">From</Label>
        <Input id="activity-from" name="from" type="date" defaultValue={query.from ?? ""} />
      </div>
      <div className="w-40 space-y-1.5">
        <Label htmlFor="activity-to">To</Label>
        <Input id="activity-to" name="to" type="date" defaultValue={query.to ?? ""} />
      </div>
      <Button type="submit">Search</Button>
      {isFiltered(query) ? (
        <Button asChild variant="ghost">
          <Link href="/activity">Clear</Link>
        </Button>
      ) : null}
    </Form>
  );
}
