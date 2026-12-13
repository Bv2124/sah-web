import Link from "next/link";
import { RetryButton } from "@/components/common/retry-button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { formatDateTimeLong } from "@/lib/format";
import { withParams } from "@/lib/url";
import type { AuditItem } from "@/types/api";

/**
 * The latest changes to the service from the activity log – who assigned, moved, started or paid, and when. The whole
 * history is a click away in Activity. `items` is null when the log couldn't be loaded (the rest of the page still shows).
 */
export function ActivityCard({ serviceId, items, hasMore }: { serviceId: string; items: AuditItem[] | null; hasMore: boolean }) {
  const href = withParams("/activity", { entityType: "Service", entityId: serviceId });
  return (
    <Card>
      <CardHeader>
        <CardTitle>Activity</CardTitle>
        <CardDescription>
          {items === null ? "We couldn't load the activity just now." : "Who changed this service, and when – newest first."}
        </CardDescription>
      </CardHeader>
      {items === null ? (
        <CardContent>
          <RetryButton size="sm" />
        </CardContent>
      ) : (
        <CardContent className="space-y-4">
          {items.length === 0 ? (
            <p className="text-sm text-muted-foreground">Nothing recorded yet.</p>
          ) : (
            <ol className="space-y-3">
              {items.map((item) => (
                <li key={item.id} className="text-sm">
                  <p>{item.description}</p>
                  <p className="text-muted-foreground">{formatDateTimeLong(item.createdAt)}</p>
                </li>
              ))}
            </ol>
          )}
          {hasMore ? (
            <Link href={href} className="inline-block text-sm font-medium underline underline-offset-4">
              See all activity for this service
            </Link>
          ) : null}
        </CardContent>
      )}
    </Card>
  );
}
