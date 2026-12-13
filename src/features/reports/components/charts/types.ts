export interface ChartSeries {
  key: string;
  label: string;
  /** One of the chart colours in globals.css, in their order: "var(--chart-1)", "var(--chart-2)", … */
  color: string;
}

/** One group of bars: its short axis name, its full name (tooltip and table) and a value per series key. */
export interface ChartRow {
  tick: string;
  label: string;
  values: Record<string, number>;
}

/** Counts are shown as "1,234"; money (in paise) as "₹1,234.00". */
export type ChartValueKind = "count" | "money";

/** The plot's whole height, x-axis names included, so a chart never scrolls inside its card. */
export const CHART_HEIGHT = 280;
