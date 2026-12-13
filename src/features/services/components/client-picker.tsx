"use client";

import { useEffect, useId, useState } from "react";
import { Search, UserRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { searchClientsAction } from "../actions";

export interface ClientOption {
  id: string;
  name: string;
  email: string;
  phone: string;
}

type Results = { state: "loading" } | { state: "failed"; message: string } | { state: "ready"; items: ClientOption[] };

/** Waits for a pause in typing before asking the API. */
const DEBOUNCE_MS = 300;

/**
 * Finds the client a service is for: type part of a name, email or phone number (or leave it empty to see the first
 * clients A to Z) and pick one. Only active client accounts are listed.
 */
export function ClientPicker({
  value,
  onChange,
  inputId,
  describedBy,
  invalid,
}: {
  value: ClientOption | null;
  onChange: (client: ClientOption | null) => void;
  inputId: string;
  describedBy?: string | undefined;
  invalid?: boolean;
}) {
  const [text, setText] = useState("");
  const [results, setResults] = useState<Results>({ state: "loading" });
  const statusId = useId();

  useEffect(() => {
    if (value) return;
    let current = true;
    const timer = setTimeout(async () => {
      setResults({ state: "loading" });
      try {
        const result = await searchClientsAction(text);
        if (!current) return;
        setResults(result.ok ? { state: "ready", items: result.data } : { state: "failed", message: result.error.message });
      } catch {
        if (current) setResults({ state: "failed", message: "We couldn't search just now. Please try again." });
      }
    }, DEBOUNCE_MS);
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [text, value]);

  if (value) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-card p-3">
        <div className="flex items-center gap-3">
          <UserRound aria-hidden className="size-5 text-muted-foreground" />
          <div>
            <p className="font-medium">{value.name}</p>
            <p className="text-sm text-muted-foreground">
              {value.email} · {value.phone}
            </p>
          </div>
        </div>
        <Button type="button" variant="outline" size="sm" onClick={() => onChange(null)}>
          Choose someone else
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <div className="relative">
        <Search aria-hidden className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          id={inputId}
          type="search"
          value={text}
          onChange={(event) => setText(event.target.value)}
          placeholder="Name, email or phone number"
          autoComplete="off"
          maxLength={80}
          className="pl-9"
          aria-invalid={invalid || undefined}
          aria-describedby={[describedBy, statusId].filter(Boolean).join(" ")}
        />
      </div>
      <p id={statusId} aria-live="polite" className="sr-only">
        {results.state === "ready" ? `${results.items.length} clients found.` : results.state === "failed" ? results.message : ""}
      </p>
      {results.state === "loading" ? (
        <div className="space-y-2">
          <Skeleton className="h-12 w-full" />
          <Skeleton className="h-12 w-full" />
        </div>
      ) : results.state === "failed" ? (
        <p className="text-sm text-destructive">{results.message}</p>
      ) : results.items.length === 0 ? (
        <p className="rounded-lg border border-dashed p-3 text-sm text-muted-foreground">
          No active client matches. Clients create their own account in the S@H app.
        </p>
      ) : (
        <ul className="divide-y rounded-lg border bg-card">
          {results.items.map((client) => (
            <li key={client.id}>
              <button
                type="button"
                onClick={() => onChange(client)}
                className="flex w-full flex-col items-start px-3 py-2 text-left outline-none hover:bg-accent/40 focus-visible:bg-accent/60 focus-visible:ring-2 focus-visible:ring-ring"
              >
                <span className="font-medium">{client.name}</span>
                <span className="text-sm text-muted-foreground">
                  {client.email} · {client.phone}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
