import type { Metadata } from "next";
import Link from "next/link";
import { unstable_rethrow } from "next/navigation";
import { Suspense } from "react";
import { UserPlus } from "lucide-react";
import { ErrorState } from "@/components/common/error-state";
import { LinkTabs } from "@/components/common/link-tabs";
import { PageHeader } from "@/components/common/page-header";
import { TableSkeleton } from "@/components/common/table-skeleton";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { DownloadMenu } from "@/features/downloads/components/download-menu";
import { OnboardForm } from "@/features/people/components/onboard-form";
import { parsePeopleQuery, type PeopleQuery } from "@/features/people/query";
import { AddRegionForm } from "@/features/regions/components/add-region-form";
import { RegionsFilters } from "@/features/regions/components/regions-filters";
import { RegionsList } from "@/features/regions/components/regions-list";
import { parseRegionsQuery, type RegionsQuery } from "@/features/regions/query";
import { CoordinatorFilters } from "@/features/settings/components/coordinator-filters";
import { CoordinatorsList } from "@/features/settings/components/coordinators-list";
import { HolidaysManager } from "@/features/settings/components/holidays-manager";
import { PricingForm, PricingSummary } from "@/features/settings/components/pricing-form";
import { SchedulingForm } from "@/features/settings/components/scheduling-form";
import { SETTINGS_PATH, parseSettingsQuery, settingsHref, settingsTabsFor } from "@/features/settings/query";
import { apiGet } from "@/lib/api";
import { isApiError } from "@/lib/api-error";
import { getMeta } from "@/lib/meta";
import { isAdmin } from "@/lib/roles";
import { requireStaff } from "@/lib/session";
import { labelOf } from "@/lib/labels";
import type { Holiday, Page, PricingSettings, SchedulingSettings } from "@/types/api";

export const metadata: Metadata = { title: "Settings" };

const failed = (error: unknown) => <ErrorState message={isApiError(error) ? error.message : "Something went wrong. Please try again."} />;

/**
 * Administrators change everything here. Coordinators get the same page with only the Pricing section, to read.
 * One section at a time, chosen by ?tab= (Regions when there is none).
 */
export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const viewer = await requireStaff();
  const params = await searchParams;
  const { tab, adding } = parseSettingsQuery(params, viewer.role);

  return (
    <>
      <PageHeader
        title="Settings"
        description={
          isAdmin(viewer.role)
            ? "Regions, coordinators, the rules for who can be given a service and when, and the prices."
            : "The prices clients are quoted. Only an administrator can change them."
        }
        actions={
          tab === "regions" ? (
            <DownloadMenu list="regions" />
          ) : tab === "coordinators" && !adding ? (
            <>
              {/* The people download reads this page's address: tab=coordinators plus the search and account filter. */}
              <DownloadMenu list="people" />
              <Button asChild>
                <Link href={settingsHref("coordinators", { add: "1" })}>
                  <UserPlus aria-hidden />
                  Add coordinator
                </Link>
              </Button>
            </>
          ) : undefined
        }
      />
      <LinkTabs
        label="Settings sections"
        tabs={settingsTabsFor(viewer.role).map((item) => ({ label: item.label, href: settingsHref(item.key), current: item.key === tab }))}
      />
      {tab === "regions" ? <RegionsSection query={parseRegionsQuery(params)} /> : null}
      {tab === "coordinators" ? <CoordinatorsSection query={parsePeopleQuery({ ...params, tab: "coordinators" }, viewer.role)} adding={adding} /> : null}
      {tab === "scheduling" ? <SchedulingSection /> : null}
      {tab === "pricing" ? <PricingSection canEdit={isAdmin(viewer.role)} /> : null}
      {tab === "holidays" ? <HolidaysSection /> : null}
    </>
  );
}

function RegionsSection({ query }: { query: RegionsQuery }) {
  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Add a region</CardTitle>
          <CardDescription>
            Clients choose a region when they book, and trainees and technicians are matched to services by region. A region is never deleted: switch it
            off to stop offering it.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <AddRegionForm />
        </CardContent>
      </Card>
      <section aria-labelledby="regions-heading">
        <h2 id="regions-heading" className="mb-3 text-lg font-semibold">
          Regions
        </h2>
        <RegionsFilters query={query} path={SETTINGS_PATH} />
        <Suspense key={JSON.stringify(query)} fallback={<TableSkeleton label="Loading the regions" />}>
          <RegionsList query={query} path={SETTINGS_PATH} />
        </Suspense>
      </section>
    </div>
  );
}

async function CoordinatorsSection({ query, adding }: { query: PeopleQuery; adding: boolean }) {
  if (adding) {
    // The People page's own onboarding form, with the role fixed: the temporary password is shown once, right here.
    const meta = await getMeta();
    return <OnboardForm regions={meta.regions} canAddCoordinator role="COORDINATOR" cancelHref={settingsHref("coordinators")} />;
  }
  return (
    <section aria-label="Coordinators">
      <p className="mb-4 max-w-3xl text-sm text-muted-foreground">
        Coordinators use this portal to book, assign and look after services. Turning an account off signs them out straight away; nothing is deleted.
      </p>
      <CoordinatorFilters query={query} />
      <Suspense key={JSON.stringify(query)} fallback={<TableSkeleton label="Loading the coordinators" />}>
        <CoordinatorsList query={query} />
      </Suspense>
    </section>
  );
}

async function SchedulingSection() {
  let settings: SchedulingSettings;
  try {
    settings = await apiGet<SchedulingSettings>("/settings/scheduling");
  } catch (error) {
    unstable_rethrow(error);
    return failed(error);
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Rest between services</CardTitle>
        <CardDescription>
          A technician is never given two services at the same time. These numbers are the least rest they need around a service, and they are checked every
          time someone is assigned or a service is moved. Services already assigned are not changed.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <SchedulingForm settings={settings} />
      </CardContent>
    </Card>
  );
}

async function PricingSection({ canEdit }: { canEdit: boolean }) {
  let settings: PricingSettings;
  let meta: Awaited<ReturnType<typeof getMeta>>;
  try {
    [settings, meta] = await Promise.all([apiGet<PricingSettings>("/settings/pricing"), getMeta()]);
  } catch (error) {
    unstable_rethrow(error);
    return failed(error);
  }
  const kinds = Object.keys(settings.hourlyRatePaise).map((type) => ({ type, label: labelOf(meta.serviceTypes, type) }));

  return (
    <Card>
      <CardHeader>
        <CardTitle>Prices</CardTitle>
        <CardDescription>
          What a client pays for an hour of each kind of service, what an overnight visit costs on top, and the share that goes to the technician.
        </CardDescription>
      </CardHeader>
      <CardContent>{canEdit ? <PricingForm settings={settings} kinds={kinds} /> : <PricingSummary settings={settings} kinds={kinds} />}</CardContent>
    </Card>
  );
}

async function HolidaysSection() {
  let holidays: Page<Holiday>;
  try {
    holidays = await apiGet<Page<Holiday>>("/holidays");
  } catch (error) {
    unstable_rethrow(error);
    return failed(error);
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Holidays</CardTitle>
        <CardDescription>
          Nobody can be assigned to a service that falls on one of these days. Technicians also set their own working days and time off in the app.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <HolidaysManager holidays={holidays.items} />
      </CardContent>
    </Card>
  );
}
