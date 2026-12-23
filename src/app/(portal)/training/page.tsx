import type { Metadata } from "next";
import { unstable_rethrow } from "next/navigation";
import { Plus } from "lucide-react";
import { CursorPager } from "@/components/common/cursor-pager";
import { EmptyState } from "@/components/common/empty-state";
import { ErrorState } from "@/components/common/error-state";
import { LinkTabs } from "@/components/common/link-tabs";
import { PageHeader } from "@/components/common/page-header";
import { StatusBadge } from "@/components/common/status-badge";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCaption, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { DownloadMenu } from "@/features/downloads/components/download-menu";
import { ModuleFormDialog } from "@/features/training/components/module-form-dialog";
import { ModuleSwitchButton } from "@/features/training/components/module-switch-button";
import { isActiveFor, parseTrainingQuery, type TrainingQuery } from "@/features/training/query";
import { apiGet } from "@/lib/api";
import { isApiError } from "@/lib/api-error";
import { formatDuration } from "@/lib/format";
import { requireStaff } from "@/lib/session";
import { withParams } from "@/lib/url";
import type { Page, TrainingModule } from "@/types/api";

export const metadata: Metadata = { title: "Training" };

const PAGE_SIZE = 20;

const TABS = [
  { show: "all", label: "All trainings" },
  { show: "on", label: "Switched on" },
  { show: "off", label: "Switched off" },
] as const;

export default async function TrainingPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireStaff();
  const query = parseTrainingQuery(await searchParams);

  return (
    <>
      <PageHeader
        title="Training"
        description="The trainings trainees work through before they can be promoted. Give a training to a trainee from their page."
        actions={
          <>
            <DownloadMenu list="training" />
            <ModuleFormDialog
              trigger={
                <Button>
                  <Plus aria-hidden />
                  Add a training
                </Button>
              }
            />
          </>
        }
      />
      <LinkTabs
        label="Which trainings"
        tabs={TABS.map((tab) => ({
          label: tab.label,
          href: withParams("/training", { show: tab.show === "all" ? null : tab.show }),
          current: query.show === tab.show,
        }))}
      />
      <Results query={query} />
    </>
  );
}

async function Results({ query }: { query: TrainingQuery }) {
  let page: Page<TrainingModule>;
  try {
    page = await apiGet<Page<TrainingModule>>("/training/modules", { isActive: isActiveFor(query.show), cursor: query.cursor, limit: PAGE_SIZE });
  } catch (error) {
    unstable_rethrow(error);
    return <ErrorState message={isApiError(error) ? error.message : "Something went wrong. Please try again."} />;
  }

  if (page.items.length === 0) {
    return (
      <EmptyState
        title={query.show === "all" ? "No trainings yet" : "No trainings here"}
        description={query.show === "all" ? "Add the first one with the button above." : "Try the other tab."}
      />
    );
  }

  const base = { show: query.show === "all" ? null : query.show };
  return (
    <>
      <div className="overflow-x-auto rounded-xl border bg-card">
        <Table>
          <TableCaption className="sr-only">Training modules</TableCaption>
          <TableHeader>
            <TableRow>
              <TableHead>Training</TableHead>
              <TableHead>Length</TableHead>
              <TableHead>Given to</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>
                <span className="sr-only">Actions</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {page.items.map((module) => (
              <TableRow key={module.id}>
                <TableCell className="max-w-md">
                  <div className="font-medium">{module.title}</div>
                  <div className="line-clamp-2 text-sm text-muted-foreground">{module.description}</div>
                </TableCell>
                <TableCell className="whitespace-nowrap">{formatDuration(module.durationMinutes)}</TableCell>
                <TableCell className="whitespace-nowrap">
                  {module.assignmentCount === 0 ? "No one yet" : `${module.assignmentCount} ${module.assignmentCount === 1 ? "trainee" : "trainees"}`}
                </TableCell>
                <TableCell>
                  <StatusBadge label={module.isActive ? "Switched on" : "Switched off"} tone={module.isActive ? "active" : "paused"} />
                </TableCell>
                <TableCell className="text-right whitespace-nowrap">
                  <ModuleFormDialog module={module} trigger={<Button variant="outline" size="sm" aria-label={`Edit ${module.title}`}>Edit</Button>} />
                  <ModuleSwitchButton module={module} />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      <CursorPager
        firstHref={query.cursor ? withParams("/training", base) : null}
        nextHref={page.nextCursor ? withParams("/training", { ...base, cursor: page.nextCursor }) : null}
      />
    </>
  );
}
