"use client";

import dynamic from "next/dynamic";
import { SahLoader } from "@/components/common/sah-loader";
import { CHART_HEIGHT } from "./types";

// Recharts measures the page to size a chart, so the plot is drawn in the browser only, with a placeholder of the same
// height meanwhile (no layout jump). Import charts from here, never from ./bars-plot.

export const BarsPlot = dynamic(() => import("./bars-plot").then((module) => module.BarsPlot), {
  ssr: false,
  loading: () => <div className="flex w-full items-center justify-center" style={{ height: CHART_HEIGHT }}><SahLoader label="Loading the chart…" size={72} /></div>,
});

export { CHART_HEIGHT, type ChartRow, type ChartSeries, type ChartValueKind } from "./types";
