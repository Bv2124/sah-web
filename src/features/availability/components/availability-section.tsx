import { unstable_rethrow } from "next/navigation";
import { ErrorState } from "@/components/common/error-state";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { apiGet } from "@/lib/api";
import { isApiError } from "@/lib/api-error";
import type { Availability } from "@/types/api";
import { TimeOffSection } from "./time-off-section";
import { WeekEditor } from "./week-editor";

/**
 * A technician's or trainee's availability on their page: working hours and time off (they set these in the app too).
 * Has its own error message, so a failure here doesn't hide the rest of the page.
 */
export async function AvailabilitySection({ personId, personName }: { personId: string; personName: string }) {
  let availability: Availability;
  try {
    availability = await apiGet<Availability>(`/availability/people/${encodeURIComponent(personId)}`);
  } catch (error) {
    unstable_rethrow(error);
    return <ErrorState title="We couldn't load their availability" message={isApiError(error) ? error.message : "Something went wrong. Please try again."} />;
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Working hours</CardTitle>
          <CardDescription>The days and hours {personName} works. They can only be given a service inside them.</CardDescription>
        </CardHeader>
        <CardContent>
          {/* A new editor when the saved week changes, so it never shows what was there before. */}
          <WeekEditor key={JSON.stringify(availability.weekly)} personId={personId} personName={personName} availability={availability} />
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>Time off</CardTitle>
          <CardDescription>Days or hours {personName} can’t work. Nobody can give them a service that touches them.</CardDescription>
        </CardHeader>
        <CardContent>
          <TimeOffSection personId={personId} personName={personName} timeOff={availability.timeOff} />
        </CardContent>
      </Card>
    </div>
  );
}
