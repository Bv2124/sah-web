import Form from "next/form";
import Link from "next/link";
import { NativeSelect } from "@/components/common/native-select";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { withParams } from "@/lib/url";
import type { Meta } from "@/types/api";
import { isFiltered, type PaymentsQuery } from "../query";

/** Filters for the payments and payouts lists. A plain GET form, so the choices live in the address. */
export function PaymentsFilters({ query, meta }: { query: PaymentsQuery; meta: Pick<Meta, "paymentStatuses" | "payoutStatuses" | "paymentMethods"> }) {
  const payments = query.view === "payments";
  const statuses = payments ? meta.paymentStatuses : meta.payoutStatuses;
  return (
    <Form key={JSON.stringify(query)} action="/payments" role="search" className="mb-4 flex flex-wrap items-end gap-3">
      {payments ? null : <input type="hidden" name="view" value={query.view} />}
      <div className="min-w-56 flex-1 space-y-1.5 sm:max-w-xs">
        <Label htmlFor="payments-q">Search</Label>
        <Input
          id="payments-q"
          name="q"
          type="search"
          defaultValue={query.q ?? ""}
          placeholder={payments ? "Code (SAH-000012) or client name" : "Code (SAH-000012) or technician name"}
          maxLength={80}
        />
      </div>
      <div className="w-44 space-y-1.5">
        <Label htmlFor="payments-status">Status</Label>
        <NativeSelect id="payments-status" name="status" defaultValue={query.status ?? ""}>
          <option value="">Any status</option>
          {statuses.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </NativeSelect>
      </div>
      {payments ? (
        <div className="w-44 space-y-1.5">
          <Label htmlFor="payments-method">Paid by</Label>
          <NativeSelect id="payments-method" name="method" defaultValue={query.method ?? ""}>
            <option value="">Any way</option>
            {meta.paymentMethods.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </NativeSelect>
        </div>
      ) : null}
      <div className="w-40 space-y-1.5">
        <Label htmlFor="payments-from">{payments ? "Service from" : "Created from"}</Label>
        <Input id="payments-from" name="from" type="date" defaultValue={query.from ?? ""} />
      </div>
      <div className="w-40 space-y-1.5">
        <Label htmlFor="payments-to">To</Label>
        <Input id="payments-to" name="to" type="date" defaultValue={query.to ?? ""} />
      </div>
      <Button type="submit">Search</Button>
      {isFiltered(query) ? (
        <Button asChild variant="ghost">
          <Link href={withParams("/payments", { view: payments ? null : query.view })}>Clear</Link>
        </Button>
      ) : null}
    </Form>
  );
}
