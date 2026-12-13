import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { DayFigures } from "@/types/api";
import { presetHref } from "../query";
import { BUCKET_HEADINGS, groupDays, type Bucket, type BucketSize } from "../series";
import { BarChartCard } from "./bar-chart-card";
import type { ChartRow, ChartSeries } from "./charts";

// The two charts of the dashboard. Colours follow the chart order in globals.css; text stays in the text colours.

const SERVICE_SERIES = [
  { key: "scheduled", label: "Scheduled", color: "var(--chart-1)" },
  { key: "completed", label: "Completed", color: "var(--chart-2)" },
  { key: "cancelled", label: "Cancelled", color: "var(--chart-3)" },
] as const satisfies readonly ChartSeries[];

const MONEY_SERIES = [
  { key: "received", label: "Received", color: "var(--chart-1)" },
  { key: "pending", label: "Pending", color: "var(--chart-2)" },
] as const satisfies readonly ChartSeries[];

const PER: Record<BucketSize, string> = { day: "per day", week: "per week", month: "per month" };

const row = (bucket: Bucket, values: Record<string, number>): ChartRow => ({ tick: bucket.tick, label: bucket.label, values });

const serviceRows = (buckets: readonly Bucket[]): ChartRow[] =>
  buckets.map((bucket) => row(bucket, { scheduled: bucket.scheduled, completed: bucket.completed, cancelled: bucket.cancelled }));

const moneyRows = (buckets: readonly Bucket[]): ChartRow[] =>
  buckets.map((bucket) => row(bucket, { received: bucket.receivedPaise, pending: bucket.duePaise }));

/** Services and payments over the chosen dates – or, for a single day, a pointer to a longer range (one day can't be compared). */
export function DashboardCharts({ days }: { days: readonly DayFigures[] }) {
  if (days.length < 2) {
    return (
      <Card className="gap-4">
        <CardHeader>
          <CardTitle>
            <h2>Charts</h2>
          </CardTitle>
          <CardDescription>The charts compare days, so they need more than one. Choose a longer range to see them.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-2">
          <Button asChild variant="outline" size="sm">
            <Link href={presetHref("week")}>This week</Link>
          </Button>
          <Button asChild variant="outline" size="sm">
            <Link href={presetHref("month")}>This month</Link>
          </Button>
        </CardContent>
      </Card>
    );
  }

  const { size, buckets } = groupDays(days);
  return (
    <div className="grid gap-6 xl:grid-cols-2">
      <BarChartCard
        title={`Services ${PER[size]}`}
        description="Scheduled: booked to start then and not cancelled. Completed and cancelled: when that happened."
        series={SERVICE_SERIES}
        rows={serviceRows(buckets)}
        kind="count"
        rowHeading={BUCKET_HEADINGS[size]}
        emptyText="No services in this period."
      />
      <BarChartCard
        title={`Payments ${PER[size]}`}
        description="Received: paid then. Pending: not paid yet, for the services that start then."
        series={MONEY_SERIES}
        rows={moneyRows(buckets)}
        kind="money"
        rowHeading={BUCKET_HEADINGS[size]}
        emptyText="No payments in this period."
      />
    </div>
  );
}
