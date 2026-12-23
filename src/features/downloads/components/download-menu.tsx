"use client";

import { useEffect, useRef, useState } from "react";
import { Check, ChevronDown, Download, X } from "lucide-react";
import { SahLoaderImage } from "@/components/common/sah-loader";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import { DownloadProblem, GENERIC_TROUBLE, downloadFile, downloadUrl, savedInWords, signInAgainUrl } from "../download";
import { DOWNLOAD_FORMATS, isDrawn, type DownloadFormat } from "../formats";
import type { DownloadListKey } from "../lists";

type Phase = { name: "idle" } | { name: "working"; format: DownloadFormat } | { name: "done" };

/** How long the button says "Downloaded" before it is ready for the next one. */
const DONE_FOR_MS = 1500;
/** Why a download stopped early: the person pressed Cancel (say so), or the page went away (nobody to tell). */
const CANCELLED = "cancelled";
const LEFT_PAGE = "left the page";

const IDLE_LABEL = "Download";
const DONE_LABEL = "Downloaded";
/** Every label the button can show. They share one grid cell, so the button keeps the widest one's width: nothing moves. */
const LABELS = [IDLE_LABEL, DONE_LABEL, ...DOWNLOAD_FORMATS.map((format) => format.working)];

/**
 * The Download menu of a staff list page: the list – with the tab and filters the page shows – as CSV, Excel, PDF,
 * Word or an image. The browser fetches and saves the file itself (it streams to disk, so a big export never sits in
 * the page's memory); the route leaves a note in a cookie when the API has answered, so the button can still say what
 * is happening, offer Cancel, and explain a refusal in words (see download.ts and handoff.ts). The image is the one
 * exception: a small JSON table is fetched by script and drawn here.
 */
export function DownloadMenu({ list }: { list: DownloadListKey }) {
  const [phase, setPhase] = useState<Phase>({ name: "idle" });
  const [announcement, setAnnouncement] = useState("");
  const running = useRef<AbortController | null>(null);
  const settling = useRef<number | undefined>(undefined);

  // Leaving the page stops a download that is still on its way.
  useEffect(
    () => () => {
      running.current?.abort(LEFT_PAGE);
      window.clearTimeout(settling.current);
    },
    [],
  );

  async function download(format: DownloadFormat) {
    const controller = new AbortController();
    running.current = controller;
    window.clearTimeout(settling.current);
    setPhase({ name: "working", format });
    setAnnouncement(format.working);
    try {
      // The page's own address carries its tab and filters; the route reads it with the page's own parser.
      const url = downloadUrl(list, window.location.search, format.query);
      const saved = isDrawn(format)
        ? await (await import("./share-image")).downloadShareImage(url, controller.signal)
        : await downloadFile(url, controller.signal, `sah-${list}.${format.key}`);
      setPhase({ name: "done" });
      setAnnouncement(""); // the toast is announced; clearing lets the next "Preparing…" be heard again
      toast.success(format.ready, { description: savedInWords(saved) });
      settling.current = window.setTimeout(() => setPhase({ name: "idle" }), DONE_FOR_MS);
    } catch (error) {
      if (controller.signal.aborted) {
        if (controller.signal.reason === CANCELLED) {
          setPhase({ name: "idle" });
          setAnnouncement("Download cancelled.");
        }
        return;
      }
      setPhase({ name: "idle" });
      setAnnouncement("");
      const problem = error instanceof DownloadProblem ? error : new DownloadProblem(GENERIC_TROUBLE);
      toast.error(
        problem.message,
        problem.signIn ? { action: { label: "Sign in", onClick: () => window.location.assign(signInAgainUrl()) } } : undefined,
      );
    } finally {
      if (running.current === controller) running.current = null;
    }
  }

  const working = phase.name === "working" ? phase.format : null;
  const label = working ? working.working : phase.name === "done" ? DONE_LABEL : IDLE_LABEL;

  return (
    <div className="relative">
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="outline" aria-busy={working ? true : undefined} className="relative overflow-hidden">
            <PhaseIcon phase={phase.name} />
            <span className="grid justify-items-center">
              {LABELS.map((text) => (
                <span key={text} className={cn("col-start-1 row-start-1", text !== label && "invisible")}>
                  {text}
                </span>
              ))}
            </span>
            <ChevronDown aria-hidden className="opacity-60" />
            {working ? <ProgressBar /> : null}
          </Button>
        </DropdownMenuTrigger>
        {/* The menu's fade, zoom and slide are still when motion is turned off (the shared menu doesn't do that itself). */}
        <DropdownMenuContent
          align="end"
          className="w-72 max-w-[calc(100vw-2rem)] motion-reduce:data-[state=closed]:animate-none motion-reduce:data-[state=open]:animate-none"
        >
          {working ? (
            <>
              <DropdownMenuLabel className="font-normal text-muted-foreground">{working.working}</DropdownMenuLabel>
              <DropdownMenuItem onSelect={() => running.current?.abort(CANCELLED)}>
                <X aria-hidden />
                Cancel download
              </DropdownMenuItem>
            </>
          ) : (
            <>
              <DropdownMenuLabel>
                Download this list
                <span className="block text-xs font-normal text-muted-foreground">With the filters on this page</span>
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              {DOWNLOAD_FORMATS.map((format) => (
                <FormatItem key={format.key} format={format} onSelect={() => void download(format)} />
              ))}
            </>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
      <span role="status" className="sr-only">
        {announcement}
      </span>
    </div>
  );
}

/** One format: its icon in a soft brand-tinted square, its name, and what it is good for. */
function FormatItem({ format, onSelect }: { format: DownloadFormat; onSelect: () => void }) {
  const Icon = format.icon;
  return (
    <DropdownMenuItem onSelect={onSelect} className="items-start gap-3 py-2">
      <span aria-hidden className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-md bg-primary/10">
        <Icon className="size-4 text-primary" />
      </span>
      <span className="grid gap-0.5">
        <span className="font-medium">{format.label}</span>
        <span className="text-xs leading-snug text-muted-foreground">{format.hint}</span>
      </span>
    </DropdownMenuItem>
  );
}

/** Download; a spinner while the file is made; then a check that pops in. Still when motion is turned off. */
function PhaseIcon({ phase }: { phase: Phase["name"] }) {
  if (phase === "working") return <SahLoaderImage size={20} />;
  if (phase === "done") {
    return <Check aria-hidden className="text-primary animate-in fade-in-0 zoom-in-50 duration-300 motion-reduce:animate-none" />;
  }
  return <Download aria-hidden />;
}

/**
 * A slim indeterminate bar along the button's foot. It is tw-animate-css's enter animation on repeat: the bar rests
 * just past the right edge and each run starts it 3.5 of its widths to the left, so it sweeps across the button.
 * With motion turned off it is a still, full bar.
 */
function ProgressBar() {
  return (
    <span aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-0.5 overflow-hidden bg-primary/15">
      <span className="absolute inset-y-0 left-full w-2/5 rounded-full bg-primary animate-in slide-in-from-left-[350%] repeat-infinite duration-1000 ease-in-out motion-reduce:left-0 motion-reduce:w-full motion-reduce:animate-none" />
    </span>
  );
}
