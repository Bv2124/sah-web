import "server-only";
import { apiFiltersFor as activityFilters, parseActivityQuery } from "@/features/activity/query";
import { apiFiltersFor as paymentsFilters, parsePaymentsQuery } from "@/features/payments/query";
import { apiFiltersFor as peopleFilters, parsePeopleQuery } from "@/features/people/query";
import { apiFiltersFor as regionsFilters, parseRegionsQuery } from "@/features/regions/query";
import { apiFiltersFor as requestsFilters, parseRequestsQuery } from "@/features/requests/query";
import { apiFiltersFor as servicesFilters, parseServicesQuery } from "@/features/services/query";
import { apiFiltersFor as trainingFilters, parseTrainingQuery } from "@/features/training/query";
import type { QueryValue } from "@/lib/api-core";
import type { ExportListType, Meta, Role } from "@/types/api";

// The lists a staff member can download, keyed by the portal page they are on (/downloads/<key>). Each one reads the
// page's own address with that page's own parser – so the file holds exactly what the page shows, every page of it,
// and an unknown or out-of-date value is dropped rather than refused – then names the API's list and its filters.
// A new list is one entry here, its source in the API, and <DownloadMenu list="…" /> on its page.

type PageParams = Record<string, string | string[] | undefined>;

/** What GET /api/reports/export is asked for: which list, and that list endpoint's own filters (no paging). */
export interface ExportRequest {
  type: ExportListType;
  filters: Record<string, QueryValue>;
}

export interface ListContext {
  /** Who is downloading: the people page shows each role its own tabs. */
  viewer: Role;
  /** GET /api/meta, for the pages that keep only the codes the API lists. Called only by those. */
  meta: () => Promise<Meta>;
}

type DownloadList = (params: PageParams, context: ListContext) => ExportRequest | Promise<ExportRequest>;

const DOWNLOAD_LISTS = {
  services: (params) => ({ type: "services", filters: servicesFilters(parseServicesQuery(params)) }),
  payments: async (params, { meta }) => {
    // One page, two lists: its view picks the client payments or the technician payouts.
    const query = parsePaymentsQuery(params, await meta());
    return { type: query.view, filters: paymentsFilters(query) };
  },
  people: (params, { viewer }) => ({ type: "people", filters: peopleFilters(parsePeopleQuery(params, viewer)) }),
  training: (params) => ({ type: "training", filters: trainingFilters(parseTrainingQuery(params)) }),
  requests: async (params, { meta }) => {
    // The export's own `type` names the list, so the request-type filter travels as `requestType` (docs/API.md).
    const { type: requestType, ...rest } = requestsFilters(parseRequestsQuery(params, await meta()));
    return { type: "requests", filters: { ...rest, requestType } };
  },
  activity: async (params, { meta }) => ({ type: "activity", filters: activityFilters(parseActivityQuery(params, await meta())) }),
  // Settings → Regions. (Settings → Coordinators downloads the "people" list: its address says tab=coordinators.)
  regions: (params) => ({ type: "regions", filters: regionsFilters(parseRegionsQuery(params)) }),
} satisfies Record<string, DownloadList>;

export type DownloadListKey = keyof typeof DOWNLOAD_LISTS;

/** Own keys only: "toString" or "__proto__" in an address is not a list. */
export const isDownloadList = (key: string): key is DownloadListKey => Object.hasOwn(DOWNLOAD_LISTS, key);

/** The API's list and filters for a list page's address. */
export const exportRequestFor = (list: DownloadListKey, params: PageParams, context: ListContext): Promise<ExportRequest> =>
  Promise.resolve(DOWNLOAD_LISTS[list](params, context));
