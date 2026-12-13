import { Star } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatDateTimeLong } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { ServiceDetail } from "@/types/api";

/** The client's review, once they have left one. The stars are decoration – the rating is also in words. */
export function ReviewCard({ review }: { review: ServiceDetail["review"] }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Review</CardTitle>
      </CardHeader>
      <CardContent>
        {review ? (
          <div className="space-y-2">
            <p className="flex items-center gap-2">
              <span aria-hidden className="flex">
                {[1, 2, 3, 4, 5].map((value) => (
                  <Star key={value} className={cn("size-4", value <= review.rating ? "fill-primary text-primary" : "text-muted-foreground")} />
                ))}
              </span>
              <span className="font-medium">{review.rating} out of 5</span>
            </p>
            {review.comment ? <p className="whitespace-pre-wrap break-words">“{review.comment}”</p> : null}
            <p className="text-sm text-muted-foreground">{formatDateTimeLong(review.createdAt)}</p>
          </div>
        ) : (
          <p className="text-muted-foreground">No review yet. The client can review the work once it is done.</p>
        )}
      </CardContent>
    </Card>
  );
}
