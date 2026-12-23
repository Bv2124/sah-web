"use client";

import { useEffect, useId, useState } from "react";
import { Search, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cappedNote } from "@/lib/paging";
import { searchPeopleAction } from "../actions";
import { TYPEAHEAD_LIMIT, type PersonOption } from "../people";

type Results = { state: "loading" } | { state: "failed"; message: string } | { state: "ready"; people: PersonOption[]; truncated: boolean };

/** Waits for a pause in typing before asking the API. */
const DEBOUNCE_MS = 300;
const ROLE_WORDS: Record<PersonOption["role"], string> = { TECHNICIAN: "Technician", TRAINEE: "Trainee" };

/**
 * The "Technician" filter of the services list: type part of a name and pick a technician or trainee. Replaces a menu of
 * everyone (which silently stopped at 100 people). The chosen person's id goes into the form as a hidden field named
 * `name`, so the filter stays an ordinary GET form; the search itself needs the browser.
 * `initial` is the person already in the address (the page looked up their name), or null.
 */
export function PersonFilter({
  name,
  inputId,
  initial,
}: {
  name: string;
  inputId: string;
  initial: { id: string; name: string } | null;
}) {
  const [chosen, setChosen] = useState(initial);
  const [text, setText] = useState("");
  const [open, setOpen] = useState(false);
  const [results, setResults] = useState<Results>({ state: "loading" });
  const listId = useId();

  useEffect(() => {
    if (chosen || !open) return;
    let current = true;
    const timer = setTimeout(async () => {
      setResults({ state: "loading" });
      try {
        const result = await searchPeopleAction(text);
        if (!current) return;
        setResults(
          result.ok ? { state: "ready", ...result.data } : { state: "failed", message: result.error.message },
        );
      } catch {
        if (current) setResults({ state: "failed", message: "We couldn't search just now. Please try again." });
      }
    }, DEBOUNCE_MS);
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [text, chosen, open]);

  function choose(person: PersonOption | null) {
    setChosen(person ? { id: person.id, name: person.name } : null);
    setText("");
    setOpen(false);
  }

  return (
    <div
      className="relative"
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
      }}
      onKeyDown={(event) => {
        if (event.key === "Escape") setOpen(false);
      }}
    >
      <input type="hidden" name={name} value={chosen?.id ?? ""} />
      {chosen ? (
        <Button
          id={inputId}
          type="button"
          variant="outline"
          className="w-full justify-between font-normal"
          aria-label={`${chosen.name} is chosen. Press to choose someone else.`}
          onClick={() => choose(null)}
        >
          <span className="truncate">{chosen.name}</span>
          <X aria-hidden className="size-4 opacity-60" />
        </Button>
      ) : (
        <>
          <Search aria-hidden className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            id={inputId}
            type="search"
            value={text}
            placeholder="Anyone – type a name"
            autoComplete="off"
            maxLength={80}
            className="pl-9"
            aria-controls={listId}
            aria-expanded={open}
            onFocus={() => setOpen(true)}
            onChange={(event) => {
              setText(event.target.value);
              setOpen(true);
            }}
            onKeyDown={(event) => {
              // Enter picks the only match instead of sending the whole filter form.
              if (event.key !== "Enter") return;
              event.preventDefault();
              if (results.state === "ready" && results.people.length === 1) choose(results.people[0]!);
            }}
          />
          {open ? (
            <div id={listId} className="absolute z-30 mt-1 w-72 max-w-[calc(100vw-2rem)] rounded-lg border bg-popover text-popover-foreground shadow-md">
              {results.state === "loading" ? (
                <p className="p-3 text-sm text-muted-foreground" role="status">
                  Searching…
                </p>
              ) : results.state === "failed" ? (
                <p className="p-3 text-sm text-destructive" role="alert">
                  {results.message}
                </p>
              ) : results.people.length === 0 ? (
                <p className="p-3 text-sm text-muted-foreground" role="status">
                  No technician or trainee matches.
                </p>
              ) : (
                <>
                  <ul className="max-h-64 divide-y overflow-y-auto">
                    {results.people.map((person) => (
                      <li key={person.id}>
                        <button
                          type="button"
                          onClick={() => choose(person)}
                          className="flex w-full flex-col items-start px-3 py-2 text-left outline-none hover:bg-accent/40 focus-visible:bg-accent/60 focus-visible:ring-2 focus-visible:ring-ring"
                        >
                          <span className="font-medium">
                            {person.name}
                            {person.isActive ? "" : " (turned off)"}
                          </span>
                          <span className="text-sm text-muted-foreground">{ROLE_WORDS[person.role]}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                  {results.truncated ? (
                    <p className="border-t p-2 text-xs text-muted-foreground" role="status">
                      {cappedNote(TYPEAHEAD_LIMIT, "of each")}
                    </p>
                  ) : null}
                </>
              )}
            </div>
          ) : null}
        </>
      )}
    </div>
  );
}
