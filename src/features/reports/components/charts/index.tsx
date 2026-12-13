"use client";

import dynamic from "next/dynamic";
import { Skeleton } from "@/components/ui/skeleton";
import { CHART_HEIGHT } from "./types";

// Recharts measures the page to size a chart, so the plot is drawn in the browser only, with a placeholder of the same
// height meanwhile (no layout jump). Import charts from here, never from ./bars-plot.

export const BarsPlot = dynamic(() => import("./bars-plot").then((module) => module.BarsPlot), {
  ssr: false,
  loading: () => <Skeleton role="status" aria-label="Loading the chart" className="w-full rounded-lg" style={{ height: CHART_HEIGHT }} />,
});

export { CHART_HEIGHT, type ChartRow, type ChartSeries, type ChartValueKind } from "./types";
