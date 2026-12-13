"use client";

import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import { toBlob } from "html-to-image";
import { BrandMark } from "@/components/layout/brand-mark";
import { cn } from "@/lib/utils";
import type { ExportTable } from "@/types/api";
import { DownloadProblem, SERVER_TROUBLE, requestDownload, saveFile, type SavedDownload } from "../download";
import { CARD_WIDTH, columnPercents, imageFileName, isNumeric, madeLine, parseExportTable, pixelRatioFor, rowsLine } from "../image";

// The share image: a list's first rows as a branded card, drawn by the browser itself so every script (Devanagari,
// Tamil, Bengali…) renders exactly as it does on screen. The Download menu loads this file only when someone picks
// the image, so html-to-image stays out of every page's bundle.

const DRAW_FAILED = "We couldn't make the image. Please try again, or download a PDF instead.";
/** Paper – the card's own background, also put behind anything html-to-image would leave transparent. */
const PAPER = "#f3efe3";

/** Fetches the list's JSON table, draws it as a card and saves the card as "<the download's name>.png". */
export async function downloadShareImage(url: string, signal: AbortSignal): Promise<SavedDownload> {
  const response = await requestDownload(url, signal);
  let json: unknown;
  try {
    json = await response.json();
  } catch (error) {
    if (signal.aborted) throw error;
    throw new DownloadProblem(SERVER_TROUBLE);
  }
  const table = parseExportTable(json);
  if (!table) throw new DownloadProblem(SERVER_TROUBLE);

  const image = await photograph(table);
  signal.throwIfAborted(); // drawing can't be stopped halfway, but a cancelled image is never saved
  const fileName = imageFileName(table.fileName);
  saveFile(image, fileName);
  return { fileName, rows: { total: table.total, included: table.rows.length } };
}

/** Renders the card off-screen, waits until it is ready to look at, and turns it into a PNG. */
async function photograph(table: ExportTable): Promise<Blob> {
  // Fixed and far to the left: laid out (so it has a size) but never seen, and never moving anything on the page.
  const host = document.createElement("div");
  host.setAttribute("aria-hidden", "true");
  host.style.cssText = "position:fixed;top:0;left:-100000px;pointer-events:none";
  document.body.append(host);
  const root = createRoot(host);
  try {
    flushSync(() => root.render(<ShareCard table={table} />));
    await document.fonts.ready;
    await new Promise((resolve) => requestAnimationFrame(resolve));
    const card = host.firstElementChild;
    if (!(card instanceof HTMLElement)) throw new DownloadProblem(DRAW_FAILED);
    const { offsetWidth: width, offsetHeight: height } = card;
    const image = await toBlob(card, { width, height, pixelRatio: pixelRatioFor(width, height), backgroundColor: PAPER });
    if (!image) throw new DownloadProblem(DRAW_FAILED);
    return image;
  } catch (error) {
    throw error instanceof DownloadProblem ? error : new DownloadProblem(DRAW_FAILED);
  } finally {
    root.unmount();
    host.remove();
  }
}

/** The card: an ink band with the brand, the title, the filters and who made it; the rows; how many there are. */
function ShareCard({ table }: { table: ExportTable }) {
  const widths = columnPercents(table.columns.map((column) => column.width));
  return (
    <div style={{ width: CARD_WIDTH }} className="bg-background font-sans text-foreground antialiased">
      <div className="bg-sidebar px-12 pt-10 pb-9 text-sidebar-foreground">
        <BrandMark tone="paper" className="text-2xl" />
        <p className="mt-6 text-4xl font-semibold tracking-tight">{table.title}</p>
        {table.filters.length > 0 ? (
          <ul className="mt-5 flex flex-wrap gap-2">
            {table.filters.map((filter) => (
              <li key={`${filter.label}:${filter.value}`} className="rounded-full bg-sidebar-accent px-3 py-1 text-sm text-sidebar-accent-foreground">
                {filter.label}: {filter.value}
              </li>
            ))}
          </ul>
        ) : null}
        <p className="mt-5 text-sm text-sidebar-foreground/80">{madeLine(table)}</p>
      </div>

      {table.rows.length === 0 ? (
        <p className="px-12 py-16 text-center text-lg text-muted-foreground">No rows match these filters.</p>
      ) : (
        <table className="w-full table-fixed border-collapse text-[15px] leading-snug">
          <colgroup>
            {table.columns.map((column, index) => (
              <col key={column.key} style={{ width: `${widths[index]}%` }} />
            ))}
          </colgroup>
          <thead>
            <tr className="bg-primary text-primary-foreground">
              {table.columns.map((column) => (
                <th key={column.key} scope="col" className={cn("px-4 py-3 text-left font-semibold", isNumeric(column.kind) && "text-right")}>
                  {column.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {table.rows.map((row, rowIndex) => (
              // Drawn once and never reordered, so a row's position is a stable key.
              <tr key={rowIndex} className={rowIndex % 2 === 0 ? "bg-background" : "bg-secondary"}>
                {table.columns.map((column, columnIndex) => (
                  <td
                    key={column.key}
                    className={cn(
                      "px-4 py-2.5 align-top break-words",
                      isNumeric(column.kind) && "text-right tabular-nums",
                      column.kind === "code" && "whitespace-nowrap",
                    )}
                  >
                    {row[columnIndex] ?? ""}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      )}

      <div className="flex items-center justify-between gap-6 border-t px-12 py-6 text-sm text-muted-foreground">
        <span>{rowsLine(table)}</span>
        <span>S@H – Service at Home</span>
      </div>
    </div>
  );
}
