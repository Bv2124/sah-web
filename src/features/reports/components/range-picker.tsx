import Form from "next/form";
import { LinkTabs } from "@/components/common/link-tabs";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { presetHref, type DashboardQuery } from "../query";
import { RANGE_PRESETS } from "../range";

/**
 * The dashboard's one row of controls: the presets first, then any dates. Plain links and a GET form, so the range
 * lives in the address (bookmarkable, and it works before the page's scripts load).
 */
export function RangePicker({ query }: { query: DashboardQuery }) {
  const { from, to } = query.range;
  return (
    <div className="flex flex-wrap items-end gap-x-6">
      <LinkTabs
        label="Date range"
        tabs={RANGE_PRESETS.map((preset) => ({ label: preset.label, href: presetHref(preset.key), current: query.preset === preset.key }))}
      />
      {/* Keyed by the range, so the boxes show the new dates after a preset is picked (a kept form would show the old ones). */}
      <Form key={`${from}:${to}`} action="/dashboard" aria-label="Choose dates" className="mb-4 flex flex-wrap items-end gap-3">
        <div className="w-40 space-y-1.5">
          <Label htmlFor="dashboard-from">From</Label>
          <Input id="dashboard-from" name="from" type="date" defaultValue={from} required />
        </div>
        <div className="w-40 space-y-1.5">
          <Label htmlFor="dashboard-to">To</Label>
          <Input id="dashboard-to" name="to" type="date" defaultValue={to} required />
        </div>
        <Button type="submit" variant="outline">
          Show
        </Button>
      </Form>
    </div>
  );
}
