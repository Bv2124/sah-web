import type { Metadata } from "next";
import Link from "next/link";
import { notFound, unstable_rethrow } from "next/navigation";
import { ErrorState } from "@/components/common/error-state";
import { PageHeader } from "@/components/common/page-header";
import { StatusBadge } from "@/components/common/status-badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { AccountStatus } from "@/features/people/components/account-status";
import { EditProfileForm } from "@/features/people/components/edit-profile-form";
import { AvailabilitySection } from "@/features/availability/components/availability-section";
import { PromotionCard } from "@/features/people/components/promotion-card";
import { canChangeRole, canEditPerson, canSwitchOff } from "@/features/people/permissions";
import { PEOPLE_TABS } from "@/features/people/query";
import { TraineeTraining } from "@/features/training/components/trainee-training";
import { apiGet } from "@/lib/api";
import { isApiError } from "@/lib/api-error";
import { formatDateTimeLong } from "@/lib/format";
import { labelOf } from "@/lib/labels";
import { collectPages } from "@/lib/paging";
import { getMeta } from "@/lib/meta";
import { requireStaff } from "@/lib/session";
import { withParams } from "@/lib/url";
import type { Meta, Page, PromotionStatus, TrainingItem, TrainingModule, UserItem } from "@/types/api";

export const metadata: Metadata = { title: "Person" };

/** A trainee has a handful of trainings; this is far more than they will ever have. */
const TRAINING_LIMIT = 100;

export default async function PersonPage({ params }: { params: Promise<{ id: string }> }) {
  const viewer = await requireStaff();
  const { id } = await params;
  const meta = await getMeta();

  let person: UserItem;
  try {
    person = await apiGet<UserItem>(`/users/${encodeURIComponent(id)}`);
  } catch (error) {
    unstable_rethrow(error); // Next's own redirect (signed out) and not-found must not be mistaken for a failure
    if (isApiError(error) && error.status === 404) notFound();
    return <ErrorState message={isApiError(error) ? error.message : "Something went wrong. Please try again."} />;
  }

  const tab = PEOPLE_TABS.find((candidate) => candidate.role === person.role)?.key ?? "technicians";
  const editable = canEditPerson(viewer, person);

  return (
    <>
      <PageHeader
        title={person.name}
        description={[labelOf(meta.roles, person.role), person.region?.name].filter(Boolean).join(" · ")}
        actions={
          <>
            <StatusBadge label={person.isActive ? "Active" : "Turned off"} tone={person.isActive ? "active" : "stopped"} />
            {person.role === "TECHNICIAN" || person.role === "TRAINEE" ? (
              <Button asChild variant="outline">
                <Link href={withParams("/services", { tab: "all", technician: person.id })}>Their services</Link>
              </Button>
            ) : null}
            {person.role === "CLIENT" && person.isActive ? (
              <Button asChild variant="outline">
                <Link href={withParams("/services/new", { client: person.id })}>Book a service</Link>
              </Button>
            ) : null}
            <Button asChild variant="outline">
              <Link href={withParams("/activity", { actorId: person.id })}>Their activity</Link>
            </Button>
            <Button asChild variant="outline">
              <Link href={withParams("/people", { tab: tab === "technicians" ? null : tab })}>Back to people</Link>
            </Button>
          </>
        }
      />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Details</CardTitle>
              <CardDescription>Joined {formatDateTimeLong(person.createdAt)}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              <dl className="grid gap-1 text-sm sm:grid-cols-[6rem_1fr]">
                <dt className="text-muted-foreground">Email</dt>
                <dd className="break-all">{person.email}</dd>
                {person.promotedAt ? (
                  <>
                    <dt className="text-muted-foreground">Promoted</dt>
                    <dd>{formatDateTimeLong(person.promotedAt)}</dd>
                  </>
                ) : null}
              </dl>
              {editable ? (
                <EditProfileForm
                  // A new form when the saved details change, so it never shows what was there before.
                  key={`${person.name}|${person.phone}|${person.regionId}|${person.role}`}
                  person={person}
                  regions={meta.regions}
                  roles={meta.roles}
                  canChangeRole={canChangeRole(viewer, person)}
                />
              ) : (
                <ReadOnlyDetails person={person} meta={meta} />
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Account</CardTitle>
              <CardDescription>
                {person.isActive ? "This account can sign in." : "This account is turned off and can't sign in."}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <AccountStatus person={person} allowed={canSwitchOff(viewer, person)} />
            </CardContent>
          </Card>
        </div>

        {person.role === "TRAINEE" || person.role === "TECHNICIAN" ? (
          <div className="space-y-6">
            {person.role === "TRAINEE" ? <TraineeSections person={person} /> : null}
            {person.isActive ? <AvailabilitySection personId={person.id} personName={person.name} /> : null}
          </div>
        ) : null}
      </div>
    </>
  );
}

function ReadOnlyDetails({ person, meta }: { person: UserItem; meta: Meta }) {
  return (
    <div className="space-y-3">
      <dl className="grid gap-1 text-sm sm:grid-cols-[6rem_1fr]">
        <dt className="text-muted-foreground">Mobile</dt>
        <dd>{person.phone}</dd>
        <dt className="text-muted-foreground">Region</dt>
        <dd>{person.region?.name ?? "—"}</dd>
        <dt className="text-muted-foreground">Role</dt>
        <dd>{labelOf(meta.roles, person.role)}</dd>
      </dl>
      <p className="text-sm text-muted-foreground">Only an administrator can change this account.</p>
    </div>
  );
}

/** A trainee's promotion progress and trainings. Each part has its own error message, so one failing doesn't hide the other. */
async function TraineeSections({ person }: { person: UserItem }) {
  const encoded = encodeURIComponent(person.id);
  const [status, training, modules] = await Promise.allSettled([
    apiGet<PromotionStatus>(`/users/${encoded}/promotion-status`),
    apiGet<Page<TrainingItem>>(`/users/${encoded}/training`, { limit: TRAINING_LIMIT }),
    // Every switched-on training, page by page – a menu that stopped at 100 would hide the rest.
    collectPages((cursor) => apiGet<Page<TrainingModule>>("/training/modules", { isActive: true, limit: 100, cursor })),
  ]);

  return (
    <div className="space-y-6">
      {status.status === "fulfilled" ? (
        <PromotionCard person={person} status={status.value} />
      ) : (
        <ErrorState title="We couldn't load their promotion progress" message={messageOf(status.reason)} />
      )}
      {training.status === "fulfilled" && modules.status === "fulfilled" ? (
        <TraineeTraining
          traineeId={person.id}
          items={training.value.items}
          modules={modules.value.items.filter((module) => !training.value.items.some((item) => item.moduleId === module.id))}
          hasMore={training.value.nextCursor !== null}
          modulesCapped={modules.value.truncated}
          canAssign={person.isActive}
        />
      ) : (
        <ErrorState
          title="We couldn't load their trainings"
          message={messageOf(training.status === "rejected" ? training.reason : modules.status === "rejected" ? modules.reason : null)}
        />
      )}
    </div>
  );
}

function messageOf(reason: unknown): string {
  unstable_rethrow(reason); // a redirect to the sign-in page is not an error to show
  return isApiError(reason) ? reason.message : "Something went wrong. Please try again.";
}
