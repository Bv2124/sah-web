"use client";

import { useState } from "react";
import { RetryButton } from "@/components/common/retry-button";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { formatDateTimeLong } from "@/lib/format";
import { labelOf } from "@/lib/labels";
import type { ChatMessage, Meta } from "@/types/api";
import { olderMessagesAction } from "../actions";

/** Older messages already loaded, and which "latest page" they belong to (a newer latest page makes them stale – see below). */
interface Older {
  /** The cursor the page gave for older messages when these were loaded. Different now → the conversation has moved on. */
  forCursor: string;
  items: ChatMessage[];
  /** The cursor for the page before these, or null when there is nothing older. */
  cursor: string | null;
}

/**
 * The conversation between the client and the people on the service – read-only here: staff aren't part of it
 * (docs/SPEC.md §8). Shows the newest messages (the API gives them oldest to newest within the page); "Older messages"
 * reads the pages before, one at a time, with the API's cursor.
 */
export function ChatHistoryCard({
  serviceId,
  messages,
  nextCursor,
  roles,
}: {
  serviceId: string;
  messages: ChatMessage[] | null;
  /** The API's cursor for the messages before `messages`, or null when there are none. */
  nextCursor: string | null;
  roles: Meta["roles"];
}) {
  const [loaded, setLoaded] = useState<Older | null>(null);
  const [loading, setLoading] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  // When new messages push the newest page along (the page refreshed itself), the older pages loaded before no longer
  // join up with it – drop them rather than show a conversation with a hole in it. "Older messages" loads them again.
  const older = loaded && loaded.forCursor === nextCursor ? loaded : null;
  const cursor = older ? older.cursor : nextCursor;
  const shown = [...(older?.items ?? []), ...(messages ?? [])];

  async function loadOlder() {
    if (!cursor || !nextCursor) return;
    setLoading(true);
    setProblem(null);
    try {
      const result = await olderMessagesAction(serviceId, cursor);
      if (!result.ok) {
        setProblem(result.error.message);
        return;
      }
      const known = new Set(shown.map((message) => message.id));
      const fresh = result.data.items.filter((message) => !known.has(message.id));
      setLoaded({ forCursor: nextCursor, items: [...fresh, ...(older?.items ?? [])], cursor: result.data.nextCursor });
    } catch {
      setProblem("We couldn't load older messages. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Chat</CardTitle>
        <CardDescription>
          Between the client and the people on the service. You can read it; only they can write.
          {cursor ? " The latest messages are shown first." : ""}
        </CardDescription>
      </CardHeader>
      <CardContent>
        {messages === null ? (
          <div className="space-y-2">
            <p className="text-sm text-destructive">We couldn’t load the chat just now.</p>
            <RetryButton size="sm" />
          </div>
        ) : shown.length === 0 ? (
          <p className="text-sm text-muted-foreground">No messages yet.</p>
        ) : (
          <div className="space-y-3">
            {cursor ? (
              <div className="flex flex-wrap items-center gap-3">
                <Button type="button" variant="outline" size="sm" disabled={loading} onClick={() => void loadOlder()}>
                  {loading ? "Loading…" : "Older messages"}
                </Button>
                {problem ? (
                  <p role="alert" className="text-sm text-destructive">
                    {problem}
                  </p>
                ) : null}
              </div>
            ) : null}
            <ol className="max-h-96 space-y-3 overflow-y-auto pr-1" aria-label="Messages, oldest first">
              {shown.map((message) => (
                <li key={message.id} className={message.senderRole === "CLIENT" ? "rounded-lg bg-secondary p-3" : "rounded-lg border p-3"}>
                  <p className="text-sm">
                    <span className="font-medium">{message.senderName}</span>{" "}
                    <span className="text-muted-foreground">
                      ({labelOf(roles, message.senderRole)}) · {formatDateTimeLong(message.createdAt)}
                    </span>
                  </p>
                  <p className="mt-1 whitespace-pre-wrap break-words">{message.body}</p>
                </li>
              ))}
            </ol>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
