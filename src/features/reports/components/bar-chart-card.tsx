"use client";

import { useId, useState } from "react";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCaption, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatRupees } from "@/lib/format";
import { cn } from "@/lib/utils";
import { formatCount } from "../numbers";
import { BarsPlot, type ChartRow, type ChartSeries, type ChartValueKind } from "./charts";

type View = "chart" | "table";

/**
 * A grouped bar chart with its key, and the same numbers as a table one click away – the chart's accessible twin, so
 * every value can be read without hovering. Gets plain data only (it runs in the browser).
 */
export function BarChartCard({
  title,
  description,
  series,
  rows,
  kind,
  rowHeading,
  emptyText,
}: {
  title: string;
  description: string;
  series: readonly ChartSeries[];
  rows: readonly ChartRow[];
  kind: ChartValueKind;
  /** The table's first column: "Day", "Week" or "Month". */
  rowHeading: string;
  /** Shown instead of a chart when every value is zero. */
  emptyText: string;
}) {
  const [view, setView] = useState<View>("chart");
  const headingId = useId();
  const formatValue = kind === "money" ? formatRupees : formatCount;
  const empty = rows.every((row) => series.every((one) => (row.values[one.key] ?? 0) === 0));

  return (
    <Card role="region" aria-labelledby={headingId} className="gap-4">
      <CardHeader>
        <CardTitle>
          <h2 id={headingId}>{title}</h2>
        </CardTitle>
        <CardDescription>{description}</CardDescription>
        {empty ? null : (
          <CardAction>
            <ViewSwitch view={view} onChange={setView} />
          </CardAction>
        )}
      </CardHeader>
      <CardContent>
        {empty ? (
          <p className="py-12 text-center text-sm text-muted-foreground">{emptyText}</p>
        ) : view === "chart" ? (
          <>
            <ul aria-label="Key" className="mb-3 flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
              {series.map((one) => (
                <li key={one.key} className="flex items-center gap-1.5">
                  <span aria-hidden className="size-2.5 rounded-[2px]" style={{ background: one.color }} />
                  {one.label}
                </li>
              ))}
            </ul>
            <BarsPlot series={series} rows={rows} kind={kind} />
          </>
        ) : (
          <Table>
            <TableCaption className="sr-only">{title}, as a table</TableCaption>
            <TableHeader>
              <TableRow>
                <TableHead>{rowHeading}</TableHead>
                {series.map((one) => (
                  <TableHead key={one.key} className="text-right">
                    {one.label}
                  </TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row) => (
                <TableRow key={row.label}>
                  <TableCell>{row.label}</TableCell>
                  {series.map((one) => (
                    <TableCell key={one.key} className="text-right tabular-nums">
                      {formatValue(row.values[one.key] ?? 0)}
                    </TableCell>
                  ))}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  );
}

function ViewSwitch({ view, onChange }: { view: View; onChange: (view: View) => void }) {
  const options: { value: View; label: string }[] = [
    { value: "chart", label: "Chart" },
    { value: "table", label: "Table" },
  ];
  return (
    <div role="group" aria-label="Show as" className="inline-flex gap-0.5 rounded-md bg-muted p-0.5">
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={view === option.value}
          onClick={() => onChange(option.value)}
          className={cn(
            "rounded px-3 py-1 text-sm font-medium outline-none focus-visible:ring-2 focus-visible:ring-ring",
            view === option.value ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground",
          )}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}
