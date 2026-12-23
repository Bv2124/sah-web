import { unstable_rethrow } from "next/navigation";
import { CursorPager } from "@/components/common/cursor-pager";
import { EmptyState } from "@/components/common/empty-state";
import { ErrorState } from "@/components/common/error-state";
import { StatusBadge } from "@/components/common/status-badge";
import { Table, TableBody, TableCaption, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { apiGet } from "@/lib/api";
import { isApiError } from "@/lib/api-error";
import { formatDateTimeLong } from "@/lib/format";
import { withParams } from "@/lib/url";
import type { Page, RegionItem } from "@/types/api";
import { apiQueryFor, isFiltered, linkParams, type RegionsQuery } from "../query";
import { openServicesInWords, peopleInWords, regionStatus } from "../words";
import { RegionSwitchButton } from "./region-switch-button";
import { RenameRegionDialog } from "./rename-region-dialog";

const PAGE_SIZE = 20;

/** The regions table: switched-on first, then A–Z (the API's order), with rename and switch off/on on each row. */
export async function RegionsList({ query, path }: { query: RegionsQuery; path: string }) {
  let page: Page<RegionItem>;
  try {
    page = await apiGet<Page<RegionItem>>("/regions", apiQueryFor(query, PAGE_SIZE));
  } catch (error) {
    unstable_rethrow(error);
    return <ErrorState message={isApiError(error) ? error.message : "Something went wrong. Please try again."} />;
  }

  if (page.items.length === 0) {
    return isFiltered(query) ? (
      <EmptyState title="No region matches" description="Try a different search, or clear the filters." />
    ) : (
      <EmptyState title="No regions yet" description="Add the first one above. Clients need at least one to book." />
    );
  }

  const base = linkParams(query);
  return (
    <>
      <div className="overflow-x-auto rounded-xl border bg-card">
        <Table>
          <TableCaption className="sr-only">Regions</TableCaption>
          <TableHeader>
            <TableRow>
              <TableHead>Region</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>People</TableHead>
              <TableHead>Open services</TableHead>
              <TableHead>Created</TableHead>
              <TableHead>Last modified</TableHead>
              <TableHead>
                <span className="sr-only">Actions</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {page.items.map((region) => {
              const status = regionStatus(region.isActive);
              return (
                <TableRow key={region.id}>
                  <TableCell className="font-medium">{region.name}</TableCell>
                  <TableCell>
                    <StatusBadge label={status.label} tone={status.tone} />
                  </TableCell>
                  <TableCell className="whitespace-nowrap">{peopleInWords(region.peopleCount)}</TableCell>
                  <TableCell className="whitespace-nowrap">{openServicesInWords(region.openServiceCount)}</TableCell>
                  <TableCell className="whitespace-nowrap">{formatDateTimeLong(region.createdAt)}</TableCell>
                  <TableCell className="whitespace-nowrap">{formatDateTimeLong(region.updatedAt)}</TableCell>
                  <TableCell className="text-right whitespace-nowrap">
                    <RenameRegionDialog region={{ id: region.id, name: region.name }} />
                    <RegionSwitchButton region={{ id: region.id, name: region.name, isActive: region.isActive }} />
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>
      <CursorPager
        firstHref={query.cursor ? withParams(path, base) : null}
        nextHref={page.nextCursor ? withParams(path, { ...base, cursor: page.nextCursor }) : null}
      />
    </>
  );
}
