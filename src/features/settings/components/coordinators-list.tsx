import Link from "next/link";
import { unstable_rethrow } from "next/navigation";
import { CursorPager } from "@/components/common/cursor-pager";
import { EmptyState } from "@/components/common/empty-state";
import { ErrorState } from "@/components/common/error-state";
import { StatusBadge } from "@/components/common/status-badge";
import { Table, TableBody, TableCaption, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { apiQueryFor, type PeopleQuery } from "@/features/people/query";
import { apiGet } from "@/lib/api";
import { isApiError } from "@/lib/api-error";
import { formatDateTimeLong } from "@/lib/format";
import { withParams } from "@/lib/url";
import type { Page, UserItem } from "@/types/api";
import { SETTINGS_PATH } from "../query";
import { CoordinatorAccountButton } from "./coordinator-account-button";

const PAGE_SIZE = 20;

/** Coordinator accounts (GET /api/users?role=COORDINATOR – the query's tab is always "coordinators" here), A–Z. */
export async function CoordinatorsList({ query }: { query: PeopleQuery }) {
  let page: Page<UserItem>;
  try {
    page = await apiGet<Page<UserItem>>("/users", apiQueryFor(query, PAGE_SIZE));
  } catch (error) {
    unstable_rethrow(error);
    return <ErrorState message={isApiError(error) ? error.message : "Something went wrong. Please try again."} />;
  }

  if (page.items.length === 0) {
    const filtered = Boolean(query.q || query.status !== "all");
    return (
      <EmptyState
        title={filtered ? "No coordinator matches" : "No coordinators yet"}
        description={filtered ? "Try a different search, or clear the filters." : "Add the first one with the button above."}
      />
    );
  }

  const base = { tab: "coordinators", q: query.q, status: query.status === "all" ? null : query.status };
  return (
    <>
      <div className="overflow-x-auto rounded-xl border bg-card">
        <Table>
          <TableCaption className="sr-only">Coordinators</TableCaption>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>Region</TableHead>
              <TableHead>Account</TableHead>
              <TableHead>Created</TableHead>
              <TableHead>
                <span className="sr-only">Actions</span>
              </TableHead>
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
                <TableCell>{person.region?.name ?? "Every region"}</TableCell>
                <TableCell>
                  <StatusBadge label={person.isActive ? "Active" : "Turned off"} tone={person.isActive ? "active" : "stopped"} />
                </TableCell>
                <TableCell className="whitespace-nowrap">{formatDateTimeLong(person.createdAt)}</TableCell>
                <TableCell className="text-right whitespace-nowrap">
                  <CoordinatorAccountButton person={{ id: person.id, name: person.name, isActive: person.isActive }} />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      <CursorPager
        firstHref={query.cursor ? withParams(SETTINGS_PATH, base) : null}
        nextHref={page.nextCursor ? withParams(SETTINGS_PATH, { ...base, cursor: page.nextCursor }) : null}
      />
    </>
  );
}
