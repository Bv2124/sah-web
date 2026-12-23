import { EmptyState } from "@/components/common/empty-state";
import { StatusBadge } from "@/components/common/status-badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCaption, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatDateTimeLong, formatDuration } from "@/lib/format";
import type { TrainingItem, TrainingModule } from "@/types/api";
import { AssignTrainingForm } from "./assign-training-form";
import { CompleteTrainingButton } from "./complete-training-button";

/** A trainee's trainings: what is scheduled and done, with "mark as done" and "give a training" for staff. */
export function TraineeTraining({
  traineeId,
  items,
  modules,
  hasMore,
  modulesCapped = false,
  canAssign,
}: {
  traineeId: string;
  items: TrainingItem[];
  /** Switched-on trainings the trainee doesn't have yet. */
  modules: TrainingModule[];
  hasMore: boolean;
  /** There are more trainings to give than were loaded (the list is read in pages up to a limit). */
  modulesCapped?: boolean;
  /** An account that is turned off can't be given new trainings. */
  canAssign: boolean;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Trainings</CardTitle>
        <CardDescription>Soonest first. Marking a training as done is final.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {items.length === 0 ? (
          <EmptyState title="No training yet" description="Give them their first training below." />
        ) : (
          <div className="overflow-x-auto rounded-lg border">
            <Table>
              <TableCaption className="sr-only">Trainings, soonest first</TableCaption>
              <TableHeader>
                <TableRow>
                  <TableHead>Training</TableHead>
                  <TableHead>When</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>
                    <span className="sr-only">Actions</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {items.map((item) => (
                  <TableRow key={item.id}>
                    <TableCell>
                      <div className="font-medium">{item.title}</div>
                      <div className="text-sm text-muted-foreground">{formatDuration(item.durationMinutes)}</div>
                    </TableCell>
                    <TableCell className="whitespace-nowrap">{formatDateTimeLong(item.scheduledFor)}</TableCell>
                    <TableCell>
                      {item.status === "COMPLETED" ? (
                        <div>
                          <StatusBadge label="Completed" tone="done" />
                          {item.completedAt ? <div className="mt-1 text-sm text-muted-foreground">{formatDateTimeLong(item.completedAt)}</div> : null}
                        </div>
                      ) : (
                        <StatusBadge label="Scheduled" tone="assigned" />
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      {item.status === "SCHEDULED" ? <CompleteTrainingButton assignmentId={item.id} title={item.title} /> : null}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
        {hasMore ? <p className="text-sm text-muted-foreground">Showing the first {items.length} trainings.</p> : null}
        {canAssign && modulesCapped ? (
          <p className="text-sm text-muted-foreground">Showing the first {modules.length} trainings to choose from. Switch off trainings that are no longer used on the Training page to shorten the list.</p>
        ) : null}
        {canAssign ? (
          <AssignTrainingForm traineeId={traineeId} modules={modules} />
        ) : (
          <p className="text-sm text-muted-foreground">This account is turned off, so it can’t be given new trainings.</p>
        )}
      </CardContent>
    </Card>
  );
}
