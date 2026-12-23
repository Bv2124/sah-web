// The Download menu's choices, in menu order. Four are files the API makes; the image is the API's JSON table drawn in
// the browser (components/share-image.tsx), so every script in it renders exactly as it does on screen. A new format
// is one entry here – plus, for a new kind of file, its writer in the API.
import { FilePenLine, FileSpreadsheet, FileText, ImageIcon, Sheet, type LucideIcon } from "lucide-react";
import type { FileQuery } from "./file-query";

/** How many rows the image shows: enough to read in a chat, few enough to stay sharp on a phone. */
export const IMAGE_ROWS = 50;

export interface DownloadFormat {
  /** Also the saved file's extension. */
  key: string;
  /** In the menu: "PDF". */
  label: string;
  /** The line under it: what the file holds and what it is good for. */
  hint: string;
  /** On the button while the file is made: "Preparing PDF…". */
  working: string;
  /** The toast once it is saved: "Your PDF is ready". */
  ready: string;
  icon: LucideIcon;
  /** What the portal asks for. */
  query: FileQuery;
}

export const DOWNLOAD_FORMATS: readonly DownloadFormat[] = [
  {
    key: "csv",
    label: "CSV",
    hint: "Up to 2,50,000 rows – opens in Excel or Google Sheets",
    working: "Preparing CSV…",
    ready: "Your CSV file is ready",
    icon: Sheet,
    query: { format: "csv" },
  },
  {
    key: "xlsx",
    label: "Excel",
    hint: "Up to 2,50,000 rows – dates and amounts ready to sort",
    working: "Preparing Excel…",
    ready: "Your Excel file is ready",
    icon: FileSpreadsheet,
    query: { format: "xlsx" },
  },
  {
    key: "pdf",
    label: "PDF",
    hint: "Up to 1,000 rows – ready to share or print",
    working: "Preparing PDF…",
    ready: "Your PDF is ready",
    icon: FileText,
    query: { format: "pdf" },
  },
  {
    key: "docx",
    label: "Word",
    hint: "Up to 1,000 rows – add notes before sharing",
    working: "Preparing Word…",
    ready: "Your Word file is ready",
    icon: FilePenLine,
    query: { format: "docx" },
  },
  {
    key: "png",
    label: "Image (PNG)",
    hint: `First ${IMAGE_ROWS} rows – for sharing in chat`,
    working: "Preparing image…",
    ready: "Your image is ready",
    icon: ImageIcon,
    query: { format: "json", purpose: "image", limit: IMAGE_ROWS },
  },
];

/** Whether the browser draws this one from the JSON table, rather than saving a file the API made. */
export const isDrawn = (format: DownloadFormat): boolean => format.query.format === "json";
