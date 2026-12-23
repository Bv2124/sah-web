# web/ – S@H portal (admins and coordinators)

Next.js 16 (App Router, Cache Components) · TypeScript strict · Tailwind CSS 4 · shadcn/ui · react-hook-form + zod · TanStack Table · Recharts · react-leaflet (OpenStreetMap) · socket.io-client · date-fns + date-fns-tz · Vitest.

> This is **not** the Next.js of older tutorials. Before using a Next.js API, read its guide in `node_modules/next/dist/docs/` (see AGENTS.md). Middleware is now `proxy.ts`, and `cacheComponents` is on: anything that reads cookies, headers or `searchParams` must render under a `<Suspense>` boundary (the `(portal)/loading.tsx` file is one).

## Structure

```
web/
├── src/
│   ├── proxy.ts                                   # first lock: no usable access token → through /api/session/refresh (a server action gets a 401 + note instead – lib/action-retry.ts renews and retries once)
│   ├── app/
│   │   ├── layout.tsx · page.tsx (redirects by role) · login/ · forgot-password/ · reset-password/ (public pages, each page + form; the reset link in the email opens the latter) · not-found.tsx · globals.css (brand theme)
│   │   ├── api/health/route.ts                    # liveness for hosting
│   │   ├── api/session/  login · logout · refresh · socket-token · forgot-password · reset-password   (route.ts each; tokens only ever in httpOnly cookies)
│   │   └── (portal)/                              # layout.tsx (menu + top bar + live updates) · loading.tsx · error.tsx
│   │       ├── dashboard · services (list · new · [id]) · people (list · new · [id]) · training · requests · payments · activity
│   │       │   · settings (staff; ADMIN edits, COORDINATOR only reads ?tab=pricing; ?tab= regions · coordinators · scheduling · pricing · holidays) · my · downloads/[list]/route.ts (a staff list as CSV, Excel, PDF, Word or the image's JSON table)
│   ├── features/<area>/                           # one folder per area: services · people · training · requests · payments · reports (dashboard) · activity · downloads
│   │                                              #   · regions (Settings → Regions) · settings (sections' address, scheduling, pricing, holidays, coordinators)
│   │   ├── actions.ts      "use server": one server action per change (role check → zod → API call → ActionResult)
│   │   ├── schemas.ts      zod schemas shared by the area's forms and its actions
│   │   ├── query.ts        reads the page's URL (tab, filters, cursor) forgivingly and builds the API query
│   │   ├── *.ts            pure helpers for the area (no React; unit-tested), e.g. services/assignment.ts, timeline.ts
│   │   ├── components/     the pieces of the area's pages (server components unless they need the browser)
│   │   └── __tests__/
│   ├── components/
│   │   ├── ui/        shadcn components (generated; edit sparingly)
│   │   ├── layout/    sidebar · top-bar · nav-links · mobile-nav · live-updates · brand-mark
│   │   └── common/    page-header · empty-state · error-state · table-skeleton · status-badge/-tones · link-tabs · cursor-pager
│   │                  confirm-dialog · field (label + hint + error wiring) · native-select
│   ├── lib/
│   │   ├── api-core.ts     one call to the API (no cookies, no Next) → ApiError          · api-error.ts
│   │   ├── api.ts          server-only: apiGet/apiPost/apiPatch/apiDelete – adds the signed-in person's token; 401 → sign-in page
│   │   │                   apiDownload – a file from the API, body unread, so a route handler can stream it on
│   │   ├── session.ts      getCurrentUser · requireUser · requireStaff · requireAdmin (asked of the API, never read from the cookie)
│   │   ├── action.ts       ActionResult (what every server action returns) · actions.ts runAction/invalidInput (server side)
│   │   ├── use-action.ts   client hook: runs an action, shows the toast, refreshes the page's data, never throws
│   │   ├── form-errors.ts  splitFieldErrors: the API's field messages onto form fields, the rest above the form
│   │   ├── query-params.ts firstParam · optionalText · optionalDay · knownCode · dayBounds (URL values never crash a page)
│   │   ├── auth/           constants · tokens · cookies · rotate (shared refresh) · route-helpers · safe-redirect · urls · notices
│   │   ├── roles.ts (menu per role) · format.ts (₹ and Asia/Kolkata) · labels.ts · meta.ts (cached GET /api/meta, tag "meta"; refreshMeta()) · url.ts · env.ts
│   │   └── socket.ts       browser only: acquireLive() – one shared live connection per tab, closed when the last user lets go
│   └── types/api.ts        types matching docs/API.md
├── tests/                  helpers.ts (fake JWTs, fetch mock, NextRequest builder) · stubs/
├── .env.example            # API_URL, NEXT_PUBLIC_SOCKET_URL, NEXT_PUBLIC_TILE_URL/_ATTRIBUTION, SESSION_COOKIE_SECURE
└── CLAUDE.md
```

Tests sit next to the code in `__tests__/` folders.

## Rules
- Server-first: load data in server components through `src/lib/api.ts`; use client components only for forms, interactive tables, maps, charts and sockets.
- Auth: route handlers under `/api/session/*` call the API and keep tokens in httpOnly, sameSite=lax cookies (secure in production). Never put tokens in localStorage or client JavaScript. The refresh cookie is only sent to `/api/session/*`. State-changing handlers call `rejectCrossSite`.
- Protect every portal route: the proxy is the first lock, **every page starts with `requireUser()`/`requireStaff()`/`requireAdmin()`** (a layout is not a lock – layouts don't re-run on client navigation), and the API is the real authority. ADMIN/COORDINATOR get the full portal; TECHNICIAN/TRAINEE/CLIENT only `/my`.
- The API decides permissions; the UI only hides what a role can't use, using `allowedActions` from the API.
- Labels for statuses, types and regions come from `GET /api/meta` (`getMeta()` + `labelOf`), never hard-coded, so a new value in the API needs no portal change.
- **Loading looks the same everywhere, and the same as the phone app.** Two animations only (`public/loaders/`, shown by `components/common/sah-loader.tsx`): the house drawing itself for **signing in** (`<LoaderOverlay variant="login">` in the login form), and the house with the orbit ring for everything else – `loading.tsx`, `<TableSkeleton>`, Suspense fallbacks, and `<WorkOverlay>` (root layout), which covers the page after 300 ms whenever a `useAction().run()` change (service creation included) is on its way to the API. No other spinners or skeletons for content (the menu and top-bar placeholders are the only exception).
- Tables: loading, empty and error states; filters and pagination kept in the URL query string (build links with `withParams`).
- Maps: react-leaflet loaded on the client only (dynamic import, no SSR), with "© OpenStreetMap contributors" visible.
- Times shown in Asia/Kolkata (24-hour); money as ₹1,234.00 with Indian digit grouping, e.g. ₹12,34,567.89 (`formatRupees`). Status is always in words, never colour alone. Brand colours only (see globals.css); heart red for warnings and destructive actions (the `--destructive` token is its darker, readable step #B52C39 – the logo keeps #D93A48).
- New menu entries go in `lib/roles.ts` (`NAV_ITEMS`) – they appear for the right roles automatically.
- Never log tokens, passwords or payment details.

## Patterns (copy these when adding a feature)
- **A change (save, assign, cancel…)** is a server action in `features/<area>/actions.ts`: `await requireStaff()` (or `requireAdmin()`) first, then `schema.safeParse(input)` → `invalidInput(error)` when it fails, then `return runAction(() => apiPost(...))`. Actions never throw to the browser; they return `ActionResult`. Export only async functions from a `"use server"` file. Test them with `@/lib/api` and `@/lib/session` mocked (see `features/services/__tests__/actions.test.ts`).
- **The browser side** calls it through `useAction().run(() => someAction(...), { success: "Saved." })`. Forms use react-hook-form + `zodResolver` with the same schema, `<Field>` for the label/hint/error wiring, and `splitFieldErrors` for what the API sends back. Use `<ConfirmDialog>` for one-click changes; destructive ones use the destructive button.
- **A list page**: `parseXQuery(searchParams, meta)` in `query.ts` (unknown values are dropped, never an error), `<LinkTabs>` + a GET filter form, then the results under `<Suspense key={JSON.stringify(query)} fallback={<TableSkeleton />}>` with `<ErrorState>`, `<EmptyState>` (a different text when filters are on) and `<CursorPager>`.
- **Pages**: build JSX outside `try` blocks, and call `unstable_rethrow(error)` first in any `catch` (so redirects and not-found still work). Pass client components only the fields they use, not whole API objects.
- **Changing what GET /api/meta lists** (regions today): the server action calls `refreshMeta()` (`lib/meta.ts`, Next's `updateTag("meta")`) after the API said yes, so booking forms and filters show it on the next read. Server actions only – a route handler would use `revalidateTag("meta", "max")`.
- **Sections of one page** (Settings): `<LinkTabs>` with `?tab=`; the first section is the default and has no `tab` in its address. Each section reads only its own params, so a section's list can reuse another page's parser (Settings → Coordinators uses the People page's `parsePeopleQuery` with tab=coordinators, so its Download menu is `list="people"`).
- **Live updates**: `acquireLive()` from `lib/socket.ts`, remove your listeners and call `release()` on cleanup. `NEXT_PUBLIC_SOCKET_URL` is fixed when the portal is built. `LiveUpdates` re-reads the page on pushes (debounced, never closer than 10 s) and, as a safety net, every 5 minutes while the socket is up (every minute while it is down); never in a hidden tab or after 10 minutes without use (`components/layout/refresh-policy.ts`).
- **Long lists**: never silently cut. Follow `nextCursor` (`collectPages` in `lib/paging.ts`) or say "Showing the first N – search to narrow" (`cappedNote`/`isCapped` read both `nextCursor` and `truncated: true`) and offer a search by name (`PersonFilter` typeahead for the services filter, search boxes in the people picker, the bulk-assign dialog and the dashboard's technician table).
- **Security headers** are built by `lib/security-headers.ts` (unit-tested) and applied in `next.config.ts`: HSTS and an enforced CSP (`'unsafe-inline'` scripts – a nonce is incompatible with `cacheComponents`; connect-src/img-src follow `NEXT_PUBLIC_SOCKET_URL`/`NEXT_PUBLIC_TILE_URL`). `CSP_REPORT_ONLY` in that file is the one switch to report-only. A new outside host (fonts, analytics, another tile server) must be added there or the browser will block it.
- **Maps**: import `PinMap`/`LiveMap` from `features/services/components/map` (they load Leaflet in the browser only). Tiles: OpenStreetMap by default, another provider through `NEXT_PUBLIC_TILE_URL`/`NEXT_PUBLIC_TILE_ATTRIBUTION` (`map/tiles.ts`); the credit line always stays visible.
- **Charts**: `<BarChartCard>` from `features/reports/components` – Recharts loads in the browser only (`charts/index.tsx`, `next/dynamic` with a same-height skeleton). Give it `series` in the order `--chart-1`, `--chart-2`, `--chart-3` (checked for colour-blind readers; a fourth series needs a fourth checked colour first, and heart red is never a series colour). Every chart has a Table view, a key for two or more series, and words for every number; one bar per day up to 31 days, then weeks, then months (`series.ts`). Fetch the figures once per request with React `cache()` when two sections need them.
- **Downloads**: the API makes every file (`GET /api/reports/export?type=…&format=csv|xlsx|pdf|docx|json` with the list's own filters). A staff list page puts `<DownloadMenu list="<key>" />` (`features/downloads/components/download-menu.tsx`) in its header actions; it has the **browser itself** fetch `/downloads/<key>?format=…&<the page's own URL params>&delivery=file&token=…` (the file streams to disk and is never held in page memory; `download.ts` + `handoff.ts`): the route leaves a note in a short-lived `sah_dl_<token>` cookie – file name and row counts, or the refusal in words with the response turned into an empty 204 – which the menu polls, so it can still show "Preparing PDF…", offer Cancel and explain a refusal in a toast. The route (`app/(portal)/downloads/[list]/route.ts`) checks for staff, answers refusals as JSON (never a redirect), maps the page's params through `features/downloads/lists.ts` – each list's own `parseXQuery` + `apiFiltersFor` – and streams the API's body through unread with its headers. The PNG is the API's JSON table drawn in the browser (`share-image.tsx`, html-to-image, loaded only when chosen). A new list = one entry in `lists.ts` (plus its source in the API) and the menu on its page; a new format = one entry in `formats.ts`.
- **Dashboard ranges** (`features/reports/range.ts`, `query.ts`): whole days in Asia/Kolkata as `YYYY-MM-DD`; presets in `RANGE_PRESETS`; anything unreadable in the URL falls back to today and a range over 366 days is cut, with a note.

## Checks
npm run typecheck (tsc --noEmit) · npm run lint · npm test · npm run build
