# sah-web – the S@H portal

The web portal for **administrators and coordinators**: services, assignment, people, training, requests, payments, reports and the activity log. Technicians, trainees and clients who sign in here only see a read-only "My services" page – they use the mobile app for everything else.

It is a Next.js app that talks to the S@H API (`../api`). It has no database of its own.

## Run it on your computer

1. Start the API first (`../api`, `npm run dev`) and make sure `api/.env` allows this portal: `CORS_ORIGINS="http://localhost:3000"`.
2. Create `web/.env.local` from `.env.example` (the defaults point at an API on `http://localhost:4000`).
3. ```bash
   npm install
   npm run dev        # http://localhost:3000
   ```
4. Sign in with a demo account from the local seed (see the root README).

## What's new

- **Pricing** – Settings → Pricing: administrators set the price per hour of each kind of service, the overnight multiplier and the technician's share (typed as ₹, "1.5×" and "70%", saved as exact paise and basis points). Coordinators see the same page read-only. A banner says so while the built-in placeholder prices are in use; "Reset to defaults" fills the boxes with the built-in numbers. Changes apply to new bookings and re-pricing; existing bookings keep their price.
- **Cancelling a service** – the dialog first asks the API what the cancellation costs and refunds (fee and refund in words and rupees) and asks again when the reason or the new "Charge the cancellation fee" box changes. Staff cancels are free unless the box is ticked; bulk cancel never charges a fee.
- **Payments** – cancellation fee, refund amount and refund reference show on the service's payment card and the Payments list. "Mark refund as sent" takes an optional UPI / bank reference. "Mark paid" on a payout stays switched off, with the reason beside it, until the client's payment is in.
- **Handover** – "Hand over to another technician" is offered on a running or held service (checklists so far are kept).
- **Dashboard** – "Refunded" and "Net received" sit next to "Payments received".
- **Booking** – the form's once-per-booking key is now sent to the API as `clientActionId`, so a repeated booking returns the same service.
- **Downloads** – PDF and Word hold up to 1,000 rows; CSV and Excel up to 2,50,000 (a bigger list is refused with the API's message in a toast).

## Checks

```bash
npm run typecheck   # TypeScript
npm run lint        # ESLint
npm test            # unit tests (Vitest)
npm run build       # production build
```

## How sign-in works (short version)

- The browser posts the email and password to the portal (`/api/session/login`), the portal asks the API, and keeps the tokens in **httpOnly cookies** – page scripts can never read them.
- `src/proxy.ts` turns away visitors with no usable access token; they pass through `/api/session/refresh`, which signs them back in quietly when the refresh cookie is still good.
- Every page checks who is asking (`requireStaff()` etc.), and the API decides what each role may see.
- Live updates use a separate 5-minute "socket token" that only opens the live connection.

More: `CLAUDE.md` (structure and rules), `../docs/API.md` (the API contract), `../docs/SPEC.md` (product rules).

## Deploying

Build once with the production values in place (`NEXT_PUBLIC_*` values are fixed at build time):

```bash
API_URL="https://api.example.com" NEXT_PUBLIC_SOCKET_URL="https://api.example.com" npm run build
npm start                        # or: BUILD_STANDALONE=true npm run build, then run .next/standalone/server.js
```

Serve it over HTTPS (cookies are Secure in production), behind a proxy that passes the visitor's address in `X-Forwarded-For` and keeps the `Host` header. `GET /api/health` is the health check.

- `NEXT_PUBLIC_SOCKET_URL` is baked into the build: change it and you must build again, or live updates and the live map stay off.
- Maps load their tiles straight from `tile.openstreetmap.org` in the visitor's browser. That is fine for a demo and light use; for real traffic set `NEXT_PUBLIC_TILE_URL` and `NEXT_PUBLIC_TILE_ATTRIBUTION` (any `{z}/{x}/{y}` provider) before building – no code change. Addresses are never sent to a map service – staff place the pin themselves.
