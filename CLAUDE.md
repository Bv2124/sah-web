# web/ – S@H portal (admins and coordinators)

Next.js (App Router) · TypeScript strict · Tailwind CSS · shadcn/ui · react-hook-form + zod · TanStack Table · Recharts · react-leaflet (OpenStreetMap) · socket.io-client · date-fns + date-fns-tz.

The Next.js app is created in phase W1. Until then this folder only holds CLAUDE.md and .env.example.

## Structure

```
web/
├── src/
│   ├── app/
│   │   ├── layout.tsx · page.tsx (redirects) · login/page.tsx
│   │   ├── api/session/  login/route.ts · logout/route.ts · refresh/route.ts · socket-token/route.ts
│   │   └── (portal)/
│   │       ├── layout.tsx                         # sidebar + top bar, by role
│   │       ├── dashboard/page.tsx                 # reports
│   │       ├── services/page.tsx · services/new/page.tsx · services/[id]/page.tsx
│   │       ├── people/page.tsx · people/new/page.tsx · people/[id]/page.tsx
│   │       ├── training/page.tsx
│   │       ├── requests/page.tsx
│   │       ├── payments/page.tsx
│   │       ├── activity/page.tsx
│   │       ├── settings/page.tsx                  # ADMIN: regions, coordinators
│   │       └── my/page.tsx                        # TECHNICIAN / TRAINEE / CLIENT: read-only own services
│   ├── components/  ui/ (shadcn) · layout/ · services/ · people/ · charts/ · map/
│   ├── lib/  api.ts (server-only fetch with the session cookie) · session.ts · socket.ts (client) · roles.ts · format.ts
│   ├── types/api.ts                               # types matching docs/API.md
│   └── middleware.ts or proxy.ts                  # route protection – whichever this Next.js version uses
├── .env.example                                   # API_URL, NEXT_PUBLIC_SOCKET_URL
└── CLAUDE.md
```

## Rules
- Server-first: load data in server components through `src/lib/api.ts`; use client components only for forms, interactive tables, maps, charts and sockets.
- Auth: route handlers under `/api/session/*` call the API and keep tokens in httpOnly, sameSite=lax cookies (secure in production). Never put tokens in localStorage or client JavaScript.
- Protect every portal route. ADMIN/COORDINATOR get the full portal; TECHNICIAN/TRAINEE/CLIENT only `/my`.
- The API decides permissions; the UI only hides what a role can't use, using `allowedActions` from the API.
- Tables: loading, empty and error states; filters and pagination kept in the URL query string.
- Maps: react-leaflet loaded on the client only (dynamic import, no SSR), with "© OpenStreetMap contributors" visible.
- Times shown in Asia/Kolkata; money as ₹1,234.00.

## Checks
npm run typecheck (tsc --noEmit) · npm run lint · npm run build
