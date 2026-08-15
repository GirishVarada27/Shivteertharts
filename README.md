# Workshop

Full-stack scaffold: React + Vite + TypeScript + Tailwind CSS on the client,
Express + TypeScript on the server, with Drizzle ORM wired up for Neon Postgres.

## Structure

```
.
├── client/   React + Vite + TypeScript + Tailwind CSS
├── server/   Express + TypeScript + Drizzle ORM (postgres-js driver, Neon)
└── package.json   root scripts (runs client + server together)
```

## Prerequisites

- Node.js 20+
- A Neon Postgres database (or any Postgres instance) if/when you wire up the database

## Setup

1. Install dependencies (root, client, and server):

   ```bash
   npm run install:all
   ```

2. Create your env files from the examples:

   ```bash
   cp client/.env.example client/.env
   cp server/.env.example server/.env
   ```

   Fill in the values (see [Environment variables](#environment-variables) below).

3. Start both client and server in dev mode:

   ```bash
   npm run dev
   ```

   - Client: http://localhost:5173
   - Server: http://localhost:3001

   The client dev server proxies `/api` requests to the server, so the
   placeholder home page can call `fetch('/api/hello')` and see the
   Express "Hello World" response.

## Scripts (root)

| Script | Description |
| --- | --- |
| `npm run dev` | Runs client and server concurrently in dev/watch mode |
| `npm run dev:client` | Runs only the client dev server |
| `npm run dev:server` | Runs only the server dev server |
| `npm run build` | Builds both client and server for production |
| `npm run install:all` | Installs dependencies in root, client, and server |

## Database (Drizzle + Neon)

The server uses [Drizzle ORM](https://orm.drizzle.team/) with the
[`postgres`](https://github.com/porsager/postgres) driver (postgres.js),
pointed at `DATABASE_URL`. The schema lives in `server/src/db/schema.ts` and
covers `users`, `session`, `account`, `verification` (Better Auth's own
tables — see below), `workshops`, `workshop_slots`, `bookings`, `payments`,
`gallery_items`, and `orders`.

After changing the schema:

1. Generate a migration: `npm run db:generate --prefix server`
2. Apply it: `npm run db:migrate --prefix server`

To load sample data (4 workshops with slots) for local development:

```bash
npm run db:seed --prefix server
```

`server/drizzle.config.ts` reads `DATABASE_URL` from `server/.env`.

## Authentication (Better Auth)

Email + password auth is wired up with [Better Auth](https://better-auth.com),
mounted at `POST/GET /api/auth/*` in `server/src/index.ts` and configured in
`server/src/auth.ts`.

- **`users`** is Better Auth's own user table (not a separate custom table) —
  `role` (`'admin' | 'customer'`, defaults to `'customer'`, client can't set
  it) and `phone` (required at signup) are added as `additionalFields`. See
  the comment at the top of `schema.ts` for the exact config shape.
- **`session`, `account`, `verification`** are Better Auth's tables, generated
  via `npx @better-auth/cli generate --config src/auth.ts` against our config
  and folded into `schema.ts` by hand to match this project's conventions
  (timezone-aware timestamps, etc). Re-run that command if you add plugins or
  social providers, and diff the output before merging.
- **Dev cookies/CORS**: the client never talks to `:3001` directly — Vite
  proxies `/api/*` to the server (see `client/vite.config.ts`), so from the
  browser's point of view everything is same-origin and cookies just work.
  `trustedOrigins: [CLIENT_URL]` in `auth.ts` is still required, because
  Better Auth validates the browser's `Origin` header (which stays
  `localhost:5173`) independently of the proxy.
- **Middleware**: `server/src/middleware/auth.ts` exports `requireAuth` and
  `requireAdmin`. Demo routes: `GET /api/me` (any signed-in user) and
  `GET /api/admin/ping` (admin only, returns 403 for a signed-in customer).
- **Admin account**: there's no separate admin login — the seeded admin logs
  in through the same `/login` form. Seed/promote it with:

  ```bash
  npm run db:seed-admin --prefix server
  ```

  Reads `ADMIN_EMAIL` / `ADMIN_PASSWORD` / `ADMIN_NAME` / `ADMIN_PHONE` from
  `server/.env`. Idempotent — safe to re-run; promotes an existing user to
  admin if the email already exists instead of erroring.

On the client: `client/src/lib/auth-client.ts` (Better Auth's React client),
`AuthProvider`/`useAuth` in `client/src/lib/AuthProvider.tsx`, pages at
`/login` and `/register`, and `ProtectedRoute` / `AdminRoute` wrapper
components in `client/src/components/` that redirect to `/login` (not
authenticated) or `/` (authenticated but not admin).

## Workshops & bookings

Backend routes (`server/src/routes/workshops.ts`, `server/src/routes/bookings.ts`):

| Route | Access | Notes |
| --- | --- | --- |
| `GET /api/workshops` | public | `open`/`closed` only, each with its upcoming slots attached |
| `GET /api/workshops/:id` | public | 404s on `draft`/missing; returns *all* slots (client filters to upcoming) |
| `GET /api/admin/workshops` | admin | every workshop regardless of status |
| `PATCH /api/admin/workshops/:id` | admin | price/status; rejects opening without a price |
| `POST /api/bookings` | signed-in user | atomic — a transaction plus a conditional `UPDATE ... WHERE seatsBooked + n <= capacity` so two concurrent requests can't oversell the last seat; rejects if the workshop isn't `open` |
| `GET /api/bookings/me` | signed-in user | own bookings, newest first, joined with slot + workshop title |
| `GET /api/admin/bookings` | admin | all bookings, filterable via `?workshopId=&date=YYYY-MM-DD&status=` |
| `PATCH /api/admin/bookings/:id` | admin | status update; cancelling a `confirmed` booking releases its seats back to the slot |

Frontend: `/workshops` (card grid, next-slot preview), `/workshops/:id`
(slot list + a "Book Now" confirmation modal — seats, contact info reviewed
from the signed-in user, calls `POST /api/bookings`), `/my-bookings`
(status-badged history), `/admin/bookings` (filterable table with inline
Mark Attended / Mark No-show). Data fetching and cache invalidation after
booking actions use [TanStack Query](https://tanstack.com/query) — see
`client/src/main.tsx` for the `QueryClientProvider` and `client/src/lib/api.ts`
for the shared fetch helper.

## Orders (receipts on top of bookings)

Every booking gets an order in the same transaction (`server/src/lib/orders.ts`
→ `createOrderForBooking`, called from `POST /api/bookings`) — human-readable
sequential number (`SA-{year}-{0000}`, retried against the DB's unique
constraint on collision), with workshop/seat/price snapshotted at booking
time so historical orders stay accurate even if the workshop's price changes
later.

| Route | Access | Notes |
| --- | --- | --- |
| `GET /api/orders/me` | signed-in user | own orders, newest first, `?status=` filter |
| `GET /api/orders/:id/receipt` | owner or admin | structured receipt data, incl. `paymentStatus`/`amountDue`; payment info pulled from the `payments` table when a payment has been recorded, otherwise "Payment due at workshop" |
| `GET /api/admin/orders` | admin | all orders, `?workshopId=&status=&from=&to=` (date range on the order's snapshotted slot time) |
| `PATCH /api/admin/orders/:id` | admin | manual status override — see note below |

`setOrderStatusForBooking` (same file) is the shared sync point: cancelling a
booking (`PATCH /api/admin/bookings/:id`) calls it to flip the matching order
to `cancelled`. The brief also specifies orders reach `completed` when a
booking's boarding status reaches `completed` (Stage 6E's "end workshop"
flow) — that stage doesn't exist yet, so `PATCH /api/admin/orders/:id`
exists as the manual-override path in the meantime; once Stage 6E is built,
wire it to call `setOrderStatusForBooking` too rather than duplicating the
status-flip logic.

Frontend: `/my-orders` (Upcoming/Past tabs — Past renders muted/grayscale),
`ReceiptModal` (itemized receipt, "Download Receipt" exports it to PNG via
[html-to-image](https://github.com/bubkoo/html-to-image)), `/admin/orders`
(filterable table). After a successful booking, `WorkshopDetail` shows a
brief toast ("Order confirmed — view it anytime in My Orders") instead of a
second full modal — there's no boarding-pass pop-out yet (Stage 6B) to avoid
stacking on top of.

## Payment status & the gateway stub

`orders.paymentStatus` (`'unpaid' | 'partially_paid' | 'paid'`) is a real
column, kept in sync by `recomputeOrderPaymentStatus` in
`server/src/lib/orders.ts` — the one place that ever writes it.
`amountDue` is **not** a column: it's always derived fresh
(`computeAmountDue`, same file) from `totalAmount` minus the sum of
`payments` rows for the order's booking, so it can't drift out of sync.

- `POST /api/admin/payments` (admin) — records a payment against a booking
  and calls `recomputeOrderPaymentStatus` in the same transaction. This is
  the minimal write path the recompute logic needed to be real and
  testable — not Stage 6's full "Record Payment" UI (no receipt-number
  auto-suggest, no running totals, no CSV export yet).
- `server/src/payments/gateway.ts` — `createPaymentIntent(order)` is a
  stub returning `{ provider: 'manual', checkoutUrl: null, status: 'not_configured' }`.
  Swapping in a real gateway later (Stripe, or a UAE-specific one like
  Telr/PayTabs/Ziina) should only mean rewriting this one function.
- `POST /api/orders/:id/pay` (signed-in owner only, not admin) calls it and
  returns the result as-is.

Frontend: `AmountDueDisplay` and `PayNowButton` (`client/src/components/PaymentStatus.tsx`)
are shared between the `/my-orders` cards and `ReceiptModal` — "Paid in
Full" badge when `paymentStatus === 'paid'`, otherwise "Amount Due: AED
{amountDue}" plus a Pay Now button (hidden once paid or if the order is
cancelled) that shows an inline "online payment is coming soon" message
after calling the stub.

This project targets a UAE-based business (AED currency, phone numbers in
+971 format, and later stages reference UAE-specific SMS/payment providers)
— all workshop prices and the seeded admin's phone use that locale
consistently throughout.

## Booking confirmation emails

Right after `POST /api/bookings` commits (outside the transaction — email is
external I/O and must never roll back a real booking), it sends two emails
via [Resend](https://resend.com): one to the customer, one to the admin
(`ADMIN_EMAIL`) with the same details plus the customer's phone.

- `server/src/lib/notify.ts` — `notify(bookingId, channel, send)` is the
  shared try/catch-and-log wrapper: it never throws, and always writes one
  `notification_logs` row (`status: 'sent' | 'failed'`, with the error
  message on failure). `channel` is plain text, not an enum, so `'sms'` /
  `'whatsapp'` can be added later without a migration — only `'email'` is
  ever sent today. Called once per recipient, so a partial failure (e.g.
  customer email sent, admin email failed) is visible per-row rather than
  as one conflated outcome.
- `server/src/emails/` — plain HTML strings with inline styles (not React
  Email — see note below), gold (`#d4af37`) and deep-teal (`#0d3b3e`)
  branded layout, "SHIVTEERTH ART" header.
- `server/src/notifications/bookingConfirmation.ts` — renders both emails
  and sends them through `notify`.

**Why HTML strings instead of React Email**, despite the brief preferring
it if easy: at install time, every `@react-email/*` package — including
the just-published latest version — carried an identical "Package no
longer supported, contact npm Support" deprecation notice, which reads
like an npm-level takedown rather than a normal maintainer deprecation.
Given a safe fallback was explicitly allowed, I skipped it rather than
pull in a package family flagged that way. Worth re-checking before
switching to it later.

**Testing note**: Resend's sandbox (unverified domain, `onboarding@resend.dev`
sender) only delivers to the account's own verified email — every other
recipient fails with a clear, logged error. That's expected, not a bug;
verify a domain at resend.com/domains and switch `RESEND_FROM_EMAIL` once
ready for real delivery to arbitrary recipients (including `ADMIN_EMAIL`).

## Admin panel: workshop/slot CRUD, payments, attendance

Full workshop and slot management, plus cash payment recording — all under
`/admin/*`, guarded by `AdminRoute` (client) and `requireAdmin` (server).

**Workshops & slots** (`server/src/routes/workshops.ts`):

| Route | Notes |
| --- | --- |
| `POST /api/admin/workshops` | create — starts `draft`, no price (same as column defaults) |
| `GET /api/admin/workshops/:id` | single workshop + *all* its slots, any status (the public version 404s on `draft`) |
| `PATCH /api/admin/workshops/:id` | now accepts every field (title/description/category/audience/imageUrl/durationMinutes), not just price/status |
| `POST /api/admin/workshops/:workshopId/slots` | add a slot |
| `PATCH /api/admin/slots/:id` | edit a slot — rejects lowering `capacity` below seats already booked |

Frontend: `/admin/workshops` (list → "Create Workshop"), `/admin/workshops/new`
and `/admin/workshops/:id` (shared `AdminWorkshopForm` — detects mode from
the route param), `WorkshopSlotsManager` embedded in edit mode for add/edit
slots. There's no separate "deactivate" concept in the schema — I exposed
all three status transitions as explicit buttons (Draft / Open for Booking /
Close Booking) so "deactivate" can mean either "stop bookings but stay
visible" (Close) or "hide again" (Draft), rather than guessing which one
the brief meant. The Stage 3B confirm-before-closing-an-open-workshop
behavior now fires on *any* transition away from `open`.

**Payments** (`server/src/routes/payments.ts`):

| Route | Notes |
| --- | --- |
| `GET /api/admin/payments` | all payments, `?workshopId=&from=&to=`, joined with customer/workshop for display |
| `GET /api/admin/payments/next-receipt-number` | suggests `RCPT-0000`-style sequential number (a suggestion only — `receiptNumber` has no uniqueness constraint, admin can override) |

Frontend: `RecordPaymentModal` (amount, method — default cash, receipt
number pre-filled from the suggestion above, notes) opens from a "Record
Payment" button per row on `/admin/bookings`. `/admin/payments` is a
filterable table (workshop + date range) with a running total for the
current filter and a client-side CSV export (no backend route — it's built
from the already-fetched, already-filtered rows).

**Attendance** on `/admin/bookings` (Mark Attended / Mark No-show) already
existed as one-click actions from Stage 4 — nothing changed there.

## Boarding passes

Every booking now carries a `boardingToken` — a JWT (`server/src/lib/boardingToken.ts`,
signed with `BOARDING_SECRET`, payload `{ bookingId, slotId }`, no expiry)
generated in `POST /api/bookings`. The booking's id is generated in app code
(`crypto.randomUUID()`) rather than left to the DB default, specifically so
the token — which embeds that id — can be signed in the same `insert` instead
of an insert-then-update. The raw token is never the scannable value on its
own; `GET /api/bookings/:id/boarding-pass` (owner or admin) returns booking/
workshop/slot details plus a QR code (base64 PNG, via the `qrcode` package)
encoding `{CLIENT_URL}/board/:boardingToken` — scanning it is Stage 6D's job,
not built yet. `bookingStatus`'s new `boardingStatus` column
(`not_started | boarded | completed`) is included in the response but not
yet transitioned anywhere — Stage 6D/6E will move it.

Frontend: `BoardingPassModal` (airline-style split layout — destination/
boarding-time/gate/passenger/seats on the left, QR code on the right, a
dashed perforation with circular notches between them) opens from "View
Boarding Pass" on confirmed bookings in `/my-bookings`, has a "Download"
button (PNG export via `html-to-image`, reusing the pattern from
`ReceiptModal`), and — per the brief — now auto-opens right after a
successful booking in `WorkshopDetail`; the "Order confirmed" toast added
in Stage 4B only fires once that pop-out is closed, so the two never stack.

## "Now boarding" reminder cron job

`GET /api/internal/send-boarding-reminders` (`server/src/routes/internal.ts`)
is meant to be called by a scheduler, not a browser — it has no user auth,
just a shared-secret header (`X-Cron-Secret`, checked against `CRON_SECRET`
via a hashed constant-time comparison so a timing attack can't help guess
it). Each run:

1. Finds bookings with `status: 'confirmed'`, `boardingStatus: 'not_started'`,
   `reminderSentAt` still null, whose slot starts 55–65 minutes from now.
2. Sends each a "✈️ Now Boarding" email (`server/src/emails/boardingReminder.ts`)
   with the workshop as "Gate"/"Boarding time", a link to `/my-orders`, and
   the same boarding-pass QR from Stage 6B attached inline (Resend's `cid`
   attachment support — an actual PNG, not just a link, per the brief's
   "same asset used in Stage 6B").
3. Stamps `reminderSentAt` **only on a successful send** — so a failed send
   naturally retries on the next run (as long as the booking is still inside
   the window), while a successful one is never resent. `notify()` (Stage 5's
   shared helper) now returns whether the send succeeded, specifically so
   this route can make that call — every other caller still just ignores
   the return value.
4. Processes matches sequentially, not in parallel — each `notify()` call
   already isolates its own failure (logs to `notification_logs`, never
   throws), so one bad send can't take down the batch either way; going
   sequential is just kinder to Resend's rate limits.

### Wiring it up as a Render Cron Job

Defined for real now in `render.yaml` (see [Deployment (Render)](#deployment-render)
below) as the `shivteerth-art-boarding-reminders` cron resource — it resolves
the server's own hostname via a `fromService` reference instead of a
hardcoded URL, and needs `CRON_SECRET` set to the same value on both that
resource and the web service.

Running every 5 minutes against a 10-minute-wide (55–65 min) matching
window means any single missed or delayed run still gets caught by the
next one or the one after — there's no need for the schedule and the
window to line up exactly.

## Door check-in: QR scanner + manual fallback

`server/src/routes/scan.ts`:

| Route | Notes |
| --- | --- |
| `POST /api/admin/board` | verifies the boarding token's JWT signature (`verifyBoardingToken`, `server/src/lib/boardingToken.ts`), then on success sets `boardingStatus: 'boarded'`, `boardedAt: now()`, and reuses Stage 6's attendance field by setting `status: 'attended'` — so boarding someone also marks them attended, admin never does it twice |
| `GET /api/admin/bookings/search?q=` | manual fallback — confirmed bookings by name/phone substring, includes each booking's `boardingToken` so the UI can submit it through the exact same `POST /api/admin/board` above (one board code path, not two) |
| `GET /api/admin/slots/:slotId/boarding-count` | `{ boarded, total }` — `total` is the slot's `seatsBooked` (cancellations already decrement it; boarding doesn't touch it), `boarded` sums seats from bookings with `boardingStatus` in `boarded`/`completed` |

**A real bug found in testing, fixed before shipping**: the success handler
sets `status: 'attended'`, so a re-scan of an already-boarded pass would hit
the generic "not confirmed" check *before* reaching the more specific,
timestamped "already boarded" one — always producing the wrong rejection
message. Fixed by checking `boardingStatus` first; `status !== 'confirmed'`
now only fires for genuinely different cases (cancelled, no-show marked
outside the scan flow).

Frontend: `/admin/scan` — pick a workshop and slot (scopes the live "X of Y
boarded" counter, refreshed after every scan), then either point the device
camera at a pass ([`@yudiel/react-qr-scanner`](https://github.com/yudiel/react-qr-scanner) —
checked for maintenance/deprecation flags before installing, same as every
new dependency added in this project) or use the search box for the manual
fallback. A full-screen green check / red X result shows for ~2 seconds
(customer name + workshop on success; the specific rejection reason,
including customer/workshop/timestamp for an already-boarded pass) before
auto-resetting to scan the next person. Camera access needs `getUserMedia`,
which requires HTTPS or `localhost` — fine in dev, worth remembering once
Stage 8 deploys this for real.

## Ending a workshop

`POST /api/admin/slots/:id/end` (in `server/src/routes/workshops.ts`, alongside
the rest of the slot routes) formally closes out a slot:

- Every booking with `boardingStatus: 'boarded'` for that slot flips to
  `'completed'`. Bookings that never boarded (no-shows, or just not
  scanned) are left completely untouched — no status change, no email.
- Each one's order syncs to `'completed'` via `setOrderStatusForBooking`
  (`server/src/lib/orders.ts`) — the same shared helper booking cancellation
  already used. This is the exact hook point Stage 4B and 6C both left
  comments about ("Stage 6E's end-workshop flow will call this too") — now
  wired up, so an order's status is still only ever written from one place.
- Each gets the "🙏 Thank You For Traveling With Us" email, sent through
  the same shared `notify()` used everywhere else (per this stage's own
  note, matching 6C's).
- Returns `{ slotId, boarded, notificationsSent, notificationsFailed }` —
  built directly from the loop's own results rather than a second query
  against `notification_logs`, since the counts are already known at that
  point in the request.
- Re-running it on an already-ended slot is a safe no-op (`boarded: 0`) —
  nothing left in `boarded` status to process.

Whether "End Workshop" is *allowed* yet (scheduled end time passed, or an
admin override) is a frontend-only gate, per the brief — the route itself
trusts anyone who's already `requireAdmin`.

**A crash found and fixed while testing this**: an idle Neon connection
was force-closed server-side mid-test and took down the *entire* Node
process with an unhandled `CONNECTION_CLOSED` error — not just the one
request. Fixed with `idle_timeout: 20` on the `postgres()` client
(`server/src/db/index.ts`), so the client proactively recycles idle
connections before Neon's pooler does it out from under it. Worth knowing
about given Render's cron job (Stage 6C) and this app's normal traffic
pattern both mean real idle gaps between requests in production.

Frontend: `/admin/slots/:id` — shows the slot's boarding count, an "End
Workshop" button (disabled with an explanation until the end time passes,
or an override checkbox unlocks it early), a `confirm()` dialog before
proceeding, and the resulting summary (attendees completed, emails
sent/failed) in place of the button once done. Linked from each slot row
in `WorkshopSlotsManager` ("End Workshop →").

## Gallery (Cloudflare R2 uploads)

`server/src/lib/r2.ts` wraps R2's S3-compatible API (`@aws-sdk/client-s3`):
`uploadToR2` puts an object under a given prefix with a random key and
returns its public URL (`R2_PUBLIC_URL` + key); `deleteFromR2` derives the
key back out of a URL it previously returned and is a no-op on any URL
that isn't ours. **The S3 endpoint (`R2_ENDPOINT`) is for authenticated
upload/read only** — it does not serve files publicly. Public serving needs
either the bucket's r2.dev subdomain or a connected custom domain enabled
under R2 → bucket → Settings → Public Access; that's `R2_PUBLIC_URL`.

`server/src/routes/gallery.ts`:

| Route | Notes |
| --- | --- |
| `GET /api/gallery` | public, ordered by `displayOrder` |
| `POST /api/admin/gallery` | multipart upload (`multer`, memory storage, 50MB limit) — `type` is inferred from the file's mimetype, not a field the admin sets; accepts an optional second `thumbnail` file (relevant for video) |
| `PATCH /api/admin/gallery/:id` | caption/displayOrder only — no re-upload |
| `DELETE /api/admin/gallery/:id` | deletes the DB row first (so the public API stops serving it immediately), then best-effort deletes the R2 object(s) — an orphaned blob in storage is harmless, a public API pointing at a deleted one isn't |

Frontend: `/admin/gallery` — upload form (file input, an optional thumbnail
input that only appears once a video file is selected, caption, display
order) plus a grid of existing items with a Delete button per item. Needed
one small fix to the shared `apiFetch` helper (`client/src/lib/api.ts`) —
it previously force-set `Content-Type: application/json` on every request,
which breaks a `FormData` upload (the browser needs to set its own
multipart boundary); it now skips that header when the body is `FormData`.

Verified against the real bucket, not mocked: uploaded a file through the
actual admin endpoint, confirmed the returned public URL serves it with
the correct content-type, confirmed it appears in `GET /api/gallery`, then
deleted it and confirmed the R2 object actually returns 404 afterward —
both through direct requests and through the Vite proxy path the browser
actually uses.

## Landing page

**`/` changed meaning.** It used to render the authenticated nav-links
utility page; that page moved to `/dashboard` (`client/src/pages/Dashboard.tsx`)
so `/` could become the public marketing page every other stage's brief
assumed it would be. `Login`/`Register` now redirect to `/dashboard` on
success (was `/`), and `AdminRoute`'s "signed in but not admin" redirect
target moved the same way.

Built from real reference material — the flyer/logo images and an actual
mockup of the target site (`landing.jpeg`), fetched from the R2 bucket
directly (listed the bucket via the S3 SDK, downloaded each file, read them
as images) once they were uploaded there rather than attached to chat.
That mockup is the authoritative style reference for the header, hero, and
About section; colors, type, and motifs (thin gold dividers with a dot/heart,
pink ribbon-style section labels) are carried through the rest of the page.

- **Brand tokens** (`client/src/index.css`, Tailwind v4's `@theme` block):
  `brand-teal`, `brand-navy`, `brand-gold` (+ light/dark), `brand-magenta`,
  `brand-purple`, `brand-orange`, `brand-cream`, `brand-ink` — eyedropped
  from the reference images. Fonts: Playfair Display (display serif) and
  Alex Brush (script tagline), loaded via Google Fonts `<link>` tags in
  `index.html` with `font-display: swap`.
- **`Logo.tsx`** — a hand-built SVG approximation of the circular
  "S" + lotus + paintbrush mark (ring via a dashed `<circle>`, the S as
  real Playfair Display text so the letterform quality is real rather than
  hand-drawn beziers, lotus as a fan of rotated ellipses, paintbrush as a
  rotated group of simple shapes). **Not visually proofed** — there's no
  browser or image-rendering tool available in this environment, so the
  proportions were reasoned about, not seen. Check it live; swap in a real
  vector export of the logo if one exists rather than iterating on this by
  more geometry-guessing.
- **`WatercolorBackground.tsx`** — blurred colored blobs via pure CSS
  (`blur-3xl` circles), not an embedded image, both to avoid conflicting
  with real overlaid text and to stay light on mobile.
- **Sections** (`client/src/components/landing/`): `LandingHeader`, `Hero`,
  `About` (photo + bio are explicitly placeholders — swap in the real
  founder photo and bio), `KidsWomen`, `GallerySection` (pulls
  `GET /api/gallery`, CSS-columns masonry, click-to-lightbox, video items
  without a custom thumbnail fall back to the video element itself with
  `preload="metadata"` for a free first-frame poster), `WhyUs`,
  `WorkshopsPreview` (pulls `GET /api/workshops`, first 3), `LandingFooter`
  (real contact info from the flyer: WhatsApp +971 582 146 007, Instagram
  @shivteerthart, Discovery Gardens Dubai). `ScrollReveal.tsx` wraps
  section content in a single once-only fade+rise (`framer-motion`,
  `whileInView`).
- **Code-splitting** (`client/src/App.tsx`): the brief calls out mobile
  load speed explicitly, so every route except `Landing` itself is now
  `React.lazy()`-loaded. This mattered — the QR scanner alone
  (`@yudiel/react-qr-scanner`) was ~60KB gzipped that a landing-page visit
  has no reason to download. Confirmed via a real production build: the
  scanner and all other admin/authenticated routes now build into their
  own separate chunks, loaded only when actually visited.

## Deployment (Render)

`render.yaml` (repo root) is a [Render Blueprint](https://render.com/docs/blueprint-spec)
defining two resources:

- **`shivteerth-art`** (web) — one Express service for everything. `npm run
  install:all && npm run build` builds both `client` (Vite → `client/dist`)
  and `server` (`tsc` → `server/dist`); `npm start` runs the compiled
  server. In production (`NODE_ENV=production`, set in the Blueprint)
  `server/src/index.ts` also serves `client/dist` as static files and falls
  back to `client/dist/index.html` for any non-`/api` route, so the SPA and
  the API are the same origin — no CORS, no cross-site cookie config, no
  separate static-site resource. `healthCheckPath: /api/health` is what
  Render polls to decide the service is up.
- **`shivteerth-art-boarding-reminders`** (cron) — hits `GET
  /api/internal/send-boarding-reminders` every 5 minutes (see the [cron job
  section](#now-boarding-reminder-cron-job) above). Its `SERVER_HOST` env
  var is resolved automatically from the web service via `fromService`
  (`property: host`) rather than hardcoded, so it can't drift if the web
  service's URL ever changes. **Optional, and not free**: Render has no free
  tier for cron jobs (a $1/month minimum applies even on the cheapest plan,
  billed per-second of actual runtime) — the web service itself stays on
  the free plan regardless. Skip this resource entirely if you don't need
  automated boarding reminders yet; boarding passes and manual check-in
  still work without it.

**Why CORS/cookies "just work" in production**: since it's one service, the
browser's requests to `/api/*` are same-origin — no `Access-Control-*`
headers or `SameSite`/cross-site cookie handling needed at all. The only
thing that has to be correct is that `BETTER_AUTH_URL` and `CLIENT_URL` both
resolve to that one service's real HTTPS URL. Rather than requiring you to
know that URL before the first deploy (Render only assigns it once the
service exists — a chicken-and-egg problem), both are left unset in
`render.yaml` and `auth.ts`/`index.ts` fall back to `RENDER_EXTERNAL_URL`,
which Render injects into every web service automatically. Only set
`BETTER_AUTH_URL`/`CLIENT_URL` by hand if you later attach a custom domain
or split this back into two services.

### Steps

1. **Push to a Git remote.** Render Blueprints deploy from a connected repo
   (this project has no git history yet — `git init`, commit, and push to
   GitHub/GitLab first).
2. **Neon**: create the project's database on [neon.tech](https://neon.tech)
   if it doesn't exist yet, and copy its connection string (the one with
   `?sslmode=require`) — that's the `DATABASE_URL` value for the next step.
   Render doesn't need to "connect" to Neon in any special way; it's just an
   env var the server reads at runtime like any other Postgres client would.
3. **New Blueprint** in the Render dashboard → point it at the repo → it
   reads `render.yaml` and shows both resources (`shivteerth-art`,
   `shivteerth-art-boarding-reminders`) for review before creating them.
4. **Set the `sync: false` env vars** on the web service (Dashboard →
   `shivteerth-art` → Environment) — everything in the [server/.env
   table](#serverenv) below except `BETTER_AUTH_SECRET`/`BOARDING_SECRET`
   (Render already generated those) and `BETTER_AUTH_URL`/`CLIENT_URL`
   (leave unset per above, unless using a custom domain). Then set
   `CRON_SECRET` on the cron job too, to that exact same value.
5. **Deploy.** First build will fail health checks until step 6 runs (the
   DB has no tables yet, though `/api/health` itself doesn't touch the DB so
   the service should still come up) — that's expected.
6. **Run the initial migration + seed against production.** Easiest from a
   local shell with `DATABASE_URL` pointed at the production Neon database
   (e.g. a temporary `server/.env.production` or an inline env var), *not*
   from the Render dashboard — there's no shell/SSH access on the free plan:
   ```bash
   cd server
   DATABASE_URL="<production Neon URL>" npm run db:migrate
   DATABASE_URL="<production Neon URL>" npm run db:seed
   DATABASE_URL="<production Neon URL>" ADMIN_EMAIL="..." ADMIN_PASSWORD="..." ADMIN_NAME="..." ADMIN_PHONE="..." npm run db:seed-admin
   ```
   Use the real values you set for `ADMIN_*` on the Render service in step 4
   so the seeded admin account's credentials match what you'd actually log
   in with.
7. **Verify**: `https://<your-service>.onrender.com/api/health` returns
   `{"status":"ok"}`, the landing page loads at `/`, and admin login works
   with the seeded account.

**A real deploy failure found doing this for real, fixed before it shipped**:
the first build failed with TypeScript errors like `Could not find a
declaration file for module 'react'` even though `@types/react` is a real
`client/package.json` devDependency. Cause: `NODE_ENV=production` is set on
the service (needed at runtime, for the static-serving branch in
`index.ts`), but Render's build step runs in that same environment — and
`npm install` treats `NODE_ENV=production` as a signal to skip
devDependencies, which is exactly where `typescript`/`vite`/`@types/react`
live. The build itself needs those. Fixed by making `buildCommand` install
with `--include=dev` explicitly rather than relying on `npm run
install:all` (which can't take that flag partway through a `&&` chain) —
see the actual command in `render.yaml`. Worth knowing if you ever change
the build command by hand in the dashboard instead of through the
Blueprint.

Note the free plan's cron and web services both spin down on idle / run on
a shared schedule — fine for demoing, but worth upgrading before this is a
real production booking site people pay through.

## Environment variables

### `server/.env`

| Variable | Description |
| --- | --- |
| `DATABASE_URL` | Neon Postgres connection string |
| `BETTER_AUTH_SECRET` | Random secret Better Auth uses to sign sessions — generate with `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"` |
| `BETTER_AUTH_URL` | The server's own base URL, e.g. `http://localhost:3001` |
| `RESEND_API_KEY` | API key for Resend (booking confirmation emails) |
| `RESEND_FROM_EMAIL` | Sender header, e.g. `Shivteerth Art <onboarding@resend.dev>` — the address must stay `onboarding@resend.dev` until a domain is verified with Resend |
| `CLIENT_URL` | URL of the client app — used for CORS, as a Better Auth trusted origin, and as the base URL encoded into boarding pass QR codes |
| `BOARDING_SECRET` | Signs boarding pass JWTs — generate the same way as `BETTER_AUTH_SECRET` |
| `CRON_SECRET` | Shared secret the scheduler sends as `X-Cron-Secret` when calling `GET /api/internal/send-boarding-reminders` — see the Cron section above |
| `R2_ENDPOINT` / `R2_BUCKET` / `R2_ACCESS_KEY_ID` / `R2_SECRET_ACCESS_KEY` | Cloudflare R2 S3-compatible API credentials, for `POST /api/admin/gallery` uploads |
| `R2_PUBLIC_URL` | The bucket's r2.dev URL or connected custom domain — what actually serves uploaded files publicly (the S3 endpoint above doesn't) |
| `ADMIN_EMAIL` / `ADMIN_PASSWORD` / `ADMIN_NAME` / `ADMIN_PHONE` | Credentials for the seeded admin account (see `npm run db:seed-admin` above); `ADMIN_EMAIL` also receives booking notifications |

### `client/.env`

The client `.env.example` tracks the same full list of vars as the server
(so the whole set the project needs lives in one place per environment).
None of them are read by client code — Vite only exposes vars prefixed with
`VITE_` to the browser, so if/when the client needs one of these directly
(e.g. a public API base URL), it'll need a `VITE_`-prefixed counterpart
added at that point.

## Notes

- The server exposes `GET /api/hello`, returning `{ "message": "Hello World" }`;
  the client's home page fetches it on load and renders the message.
- No order/receipt layer, payments, email notifications, or admin workshop
  slot management (create/edit slots) exist yet — those are later stages.
