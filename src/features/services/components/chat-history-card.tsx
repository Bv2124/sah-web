import { RetryButton } from "@/components/common/retry-button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { formatDateTimeLong } from "@/lib/format";
import { labelOf } from "@/lib/labels";
import type { ChatMessage, Meta } from "@/types/api";

/**
 * The conversation between the client and the people on the service – read-only here: staff aren't part of it
 * (docs/SPEC.md §8). Shows the newest messages; the API gives them oldest to newest within the page.
 */
export function ChatHistoryCard({ messages, hasOlder, roles }: { messages: ChatMessage[] | null; hasOlder: boolean; roles: Meta["roles"] }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Chat</CardTitle>
        <CardDescription>
          Between the client and the people on the service. You can read it; only they can write.
          {hasOlder ? " Only the latest messages are shown." : ""}
        </CardDescription>
      </CardHeader>
      <CardContent>
        {messages === null ? (
          <div className="space-y-2">
            <p className="text-sm text-destructive">We couldn’t load the chat just now.</p>
            <RetryButton size="sm" />
          </div>
        ) : messages.length === 0 ? (
          <p className="text-sm text-muted-foreground">No messages yet.</p>
        ) : (
          <ol className="max-h-96 space-y-3 overflow-y-auto pr-1" aria-label="Messages, oldest first">
            {messages.map((message) => (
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
        )}
      </CardContent>
    </Card>
  );
}
