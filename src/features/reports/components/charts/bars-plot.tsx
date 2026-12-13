"use client";

import { Bar, BarChart, CartesianGrid, Tooltip, XAxis, YAxis, type TooltipContentProps } from "recharts";
import { formatRupees } from "@/lib/format";
import { formatCount, rupeeTicks } from "../../numbers";
import { CHART_HEIGHT, type ChartRow, type ChartSeries, type ChartValueKind } from "./types";

// Import BarsPlot from "./index" (loaded in the browser only), never from this file.

type Datum = { tick: string; label: string } & Record<string, number | string>;

const AXIS_TEXT = { fill: "var(--muted-foreground)", fontSize: 12 };

/**
 * Grouped bars: thin (at most 24px), rounded at the value end and square on the baseline, 2px apart, on hairline
 * gridlines. Hovering or arrowing to a group shows every series' value for it.
 */
export function BarsPlot({ series, rows, kind }: { series: readonly ChartSeries[]; rows: readonly ChartRow[]; kind: ChartValueKind }) {
  const data: Datum[] = rows.map((row) => ({ ...row.values, tick: row.tick, label: row.label }));
  const largest = Math.max(0, ...rows.flatMap((row) => series.map((one) => row.values[one.key] ?? 0)));
  const formatValue = kind === "money" ? formatRupees : formatCount;
  const formatTick = kind === "money" ? rupeeTicks(largest) : formatCount;

  return (
    <BarChart
      responsive
      data={data}
      style={{ width: "100%", height: CHART_HEIGHT }}
      barGap={2}
      barCategoryGap="20%"
      margin={{ top: 8, right: 4, bottom: 0, left: 0 }}
    >
      <CartesianGrid vertical={false} stroke="var(--border)" />
      <XAxis dataKey="tick" tickLine={false} axisLine={{ stroke: "var(--border)" }} tick={AXIS_TEXT} interval="preserveStartEnd" minTickGap={8} />
      <YAxis width="auto" allowDecimals={false} tickLine={false} axisLine={false} tick={AXIS_TEXT} tickFormatter={(value: number) => formatTick(value)} />
      <Tooltip cursor={{ fill: "var(--muted)" }} content={(props) => <PlotTooltip {...props} series={series} formatValue={formatValue} />} />
      {series.map((one) => (
        <Bar key={one.key} dataKey={one.key} name={one.label} fill={one.color} radius={[4, 4, 0, 0]} maxBarSize={24} />
      ))}
    </BarChart>
  );
}

/** The group's full name, then each series: a short line in its colour, the value (strong) and the series name. */
function PlotTooltip({
  active,
  payload,
  series,
  formatValue,
}: Pick<TooltipContentProps, "active" | "payload"> & { series: readonly ChartSeries[]; formatValue: (value: number) => string }) {
  const datum = payload?.[0]?.payload as Datum | undefined;
  if (!active || !datum) return null;
  return (
    <div className="rounded-lg border bg-popover px-3 py-2 text-sm text-popover-foreground shadow-md">
      <p className="mb-1 text-muted-foreground">{datum.label}</p>
      <ul className="space-y-0.5">
        {series.map((one) => (
          <li key={one.key} className="flex items-center gap-2">
            <span aria-hidden className="h-0.5 w-3 rounded-full" style={{ background: one.color }} />
            <span className="font-semibold tabular-nums">{formatValue(Number(datum[one.key] ?? 0))}</span>
            <span className="text-muted-foreground">{one.label}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
