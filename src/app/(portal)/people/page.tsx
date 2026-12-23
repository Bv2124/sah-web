import type { Metadata } from "next";
import Link from "next/link";
import { unstable_rethrow } from "next/navigation";
import { UserPlus } from "lucide-react";
import { CursorPager } from "@/components/common/cursor-pager";
import { EmptyState } from "@/components/common/empty-state";
import { ErrorState } from "@/components/common/error-state";
import { LinkTabs } from "@/components/common/link-tabs";
import { PageHeader } from "@/components/common/page-header";
import { StatusBadge } from "@/components/common/status-badge";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCaption, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { DownloadMenu } from "@/features/downloads/components/download-menu";
import { PeopleFilters } from "@/features/people/components/people-filters";
import { PEOPLE_TABS, apiQueryFor, parsePeopleQuery, tabsFor, type PeopleQuery } from "@/features/people/query";
import { apiGet } from "@/lib/api";
import { isApiError } from "@/lib/api-error";
import { getMeta } from "@/lib/meta";
import { requireStaff } from "@/lib/session";
import { withParams } from "@/lib/url";
import type { Page, UserItem } from "@/types/api";

export const metadata: Metadata = { title: "People" };

const PAGE_SIZE = 20;

export default async function PeoplePage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const viewer = await requireStaff();
  const query = parsePeopleQuery(await searchParams, viewer.role);
  const meta = await getMeta();
  const tab = PEOPLE_TABS.find((candidate) => candidate.key === query.tab)!;

  return (
    <>
      <PageHeader
        title="People"
        description="Technicians, trainees, clients and coordinators. Open a person to see their details, training and account."
        actions={
          <>
            <DownloadMenu list="people" />
            <Button asChild>
              <Link href="/people/new">
                <UserPlus aria-hidden />
                {viewer.role === "ADMIN" ? "Add a person" : "Add a trainee"}
              </Link>
            </Button>
          </>
        }
      />
      <LinkTabs
        label="Which people"
        tabs={tabsFor(viewer.role).map((item) => ({
          label: item.label,
          href: withParams("/people", { tab: item.key === "technicians" ? null : item.key }),
          current: item.key === query.tab,
        }))}
      />
      <PeopleFilters query={query} regions={meta.regions} />
      <Results query={query} tabLabel={tab.label.toLowerCase()} />
    </>
  );
}

async function Results({ query, tabLabel }: { query: PeopleQuery; tabLabel: string }) {
  let page: Page<UserItem>;
  try {
    page = await apiGet<Page<UserItem>>("/users", apiQueryFor(query, PAGE_SIZE));
  } catch (error) {
    unstable_rethrow(error);
    return <ErrorState message={isApiError(error) ? error.message : "Something went wrong. Please try again."} />;
  }

  if (page.items.length === 0) {
    const filtered = Boolean(query.q || query.region || query.status !== "all");
    return (
      <EmptyState
        title={filtered ? "No one matches" : `No ${tabLabel} yet`}
        description={filtered ? "Try a different search, or clear the filters." : "They will appear here once they've joined."}
      />
    );
  }

  const base = { tab: query.tab === "technicians" ? null : query.tab, q: query.q, region: query.region, status: query.status === "all" ? null : query.status };
  return (
    <>
      <div className="overflow-x-auto rounded-xl border bg-card">
        <Table>
          <TableCaption className="sr-only">People</TableCaption>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>Phone</TableHead>
              <TableHead>Region</TableHead>
              <TableHead>Account</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {page.items.map((person) => (
              <TableRow key={person.id}>
                <TableCell>
                  <Link href={`/people/${person.id}`} className="font-medium underline-offset-4 hover:underline focus-visible:underline">
                    {person.name}
                  </Link>
                  <div className="text-sm text-muted-foreground">{person.email}</div>
                </TableCell>
                <TableCell className="whitespace-nowrap">{person.phone}</TableCell>
                <TableCell>{person.region?.name ?? "—"}</TableCell>
                <TableCell>
                  <StatusBadge label={person.isActive ? "Active" : "Turned off"} tone={person.isActive ? "active" : "stopped"} />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      <CursorPager
        firstHref={query.cursor ? withParams("/people", base) : null}
        nextHref={page.nextCursor ? withParams("/people", { ...base, cursor: page.nextCursor }) : null}
      />
    </>
  );
}
