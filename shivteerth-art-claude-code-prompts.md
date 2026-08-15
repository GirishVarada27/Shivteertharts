# Claude Code Prompts — Shivteerth Art Booking Platform

Stack: React + Vite (frontend) · Express (backend) · Better Auth · Neon Postgres · Render (hosting) · Resend (email)

SMS is intentionally skipped for now — UAE Sender ID registration through Twilio is expensive and currently on hold for international senders. All "text" moments (booking confirmation, boarding reminder, boarding complete, thank-you) run through email only. A shared `notify()` function is used throughout so SMS or WhatsApp Business API can be added later as a second channel without restructuring anything — see the note at the end of Stage 6C.

Paste these into Claude Code **one at a time, in order**. Review/test each stage before moving to the next — don't paste them all at once. Replace anything in `{{...}}` before pasting.

---

## Stage 0 — Accounts you need before starting

Sign up and grab keys for:
- [ ] Neon (Postgres) — connection string
- [ ] Resend — API key (transactional email)
- [ ] Render — for deployment later

You don't need these keys yet, just have them ready for Stage 4.

---

## Stage 1 — Project scaffold

```
Set up a new full-stack project with this structure:

- /client: React + Vite + TypeScript, Tailwind CSS
- /server: Express + TypeScript
- Root-level package.json with concurrently to run both client and server in dev mode
- /server uses Drizzle ORM configured for Neon Postgres (postgres driver, not the old pg one)
- .env.example files in both /client and /server listing all env vars we'll need:
  DATABASE_URL, BETTER_AUTH_SECRET, BETTER_AUTH_URL, RESEND_API_KEY, CLIENT_URL
- .gitignore for node, env files, build output
- README with setup instructions

Don't add auth or database schema yet — just get the scaffold running with a
"Hello World" API route and a placeholder React page that fetches it.
```

---

## Stage 2 — Database schema

```
Design the Drizzle schema for this app in /server/db/schema.ts:

Tables:
1. users — id, email, phone, name, role (enum: 'admin' | 'customer'),
   createdAt. This will be extended by Better Auth's own user table — check
   Better Auth docs for how to add custom fields (role, phone) to its schema
   rather than making a separate table if that's the recommended pattern.

2. workshops — id, title, description, category (e.g. 'Acrylic Painting',
   'Lippan Art', 'Traditional Art'), audience ('kids' | 'women' | 'all'),
   imageUrl, durationMinutes, price (nullable — set by admin before
   opening booking), status (enum: 'draft' | 'open' | 'closed', default
   'draft' — full behavior detailed in Stage 3B), createdAt.

3. workshop_slots — id, workshopId (FK), startTime, endTime, capacity,
   seatsBooked, location, createdAt.

4. bookings — id, slotId (FK), userId (FK), customerName, customerEmail,
   customerPhone, numberOfSeats, status (enum: 'confirmed' | 'cancelled' |
   'attended' | 'no_show'), createdAt.

5. payments — id, bookingId (FK), amount, method (enum: 'cash' | 'other'),
   receiptNumber, paidAt, recordedByAdminId, notes.

6. gallery_items — id, type ('image' | 'video'), url, thumbnailUrl, caption,
   displayOrder, createdAt.

7. orders — id, bookingId (FK), orderNumber, workshopTitle, slotStartTime,
   seats, pricePerSeat, totalAmount, status (enum: 'in_progress' |
   'completed' | 'cancelled'), paymentStatus (enum: 'unpaid' |
   'partially_paid' | 'paid', default 'unpaid'), createdAt. (Full detail
   on how this is used comes in Stage 4B and 4C — just get the table
   shape right now.)

Generate the Drizzle migration and push it to Neon. Add a seed script with
3-4 sample workshops and slots so I have something to look at.
```

---

## Stage 3 — Auth (Better Auth, two roles)

```
Integrate Better Auth into /server with:

- Email + password sign-up/login for customers (also support phone number
  as a required field at signup, stored on the user)
- A single hardcoded-in-env admin account (or a seeded admin user) that logs
  in through the same flow but has role: 'admin'
- Role-based middleware: requireAuth and requireAdmin for protecting routes
- Session handling that works with the Vite dev server proxying to Express
  (cookies, CORS config for localhost first)

On the client, set up:
- AuthProvider / useAuth hook wrapping Better Auth's client
- /login and /register pages (simple, unstyled for now — styling comes later)
- A ProtectedRoute wrapper component that redirects to /login if not
  authenticated, and a AdminRoute wrapper that redirects if role !== 'admin'

Test that I can register a customer, log in, log out, and that hitting an
admin-only API route as a customer returns 403.
```

---

## Stage 3B — Admin pricing controls & booking status

```
Add pricing and a booking-open/closed state to workshops, controlled
entirely by admin, before the public booking flow is built:

Backend:
- Add to the workshops table: `status` enum ('draft' | 'open' | 'closed'),
  default 'draft'. A workshop must have a non-null `price` set before it
  can move to 'open' — enforce this server-side, don't rely on the
  frontend to prevent it.
- PATCH /api/admin/workshops/:id (requireAdmin) — update price and/or
  status. If status is being set to 'open' and price is null/0, reject
  with a clear error ("Set a price before opening for booking").
- GET /api/workshops (public) — only return workshops with status 'open'
  or 'closed' (never 'draft' — those aren't public yet). Include the
  status field so the frontend can render the right banner.
- In POST /api/bookings (Stage 4), reject the booking if the workshop's
  status isn't 'open' — return a clear error like "This workshop is no
  longer accepting bookings."

Frontend:
- Admin workshop form (create/edit, from Stage 6's workshop CRUD): price
  input, and a status control — a simple toggle or button pair ("Open for
  Booking" / "Close Booking"), disabled/grayed until a price is set, with
  a confirmation prompt before closing an already-open workshop (since
  people may be mid-booking).
- Public workshop cards and detail page: show a banner ribbon on the
  card — "NOW BOOKING" in a bright gold/green badge for status 'open',
  "BOOKING CLOSED" in a muted grey badge for status 'closed'. On closed
  workshops, disable/hide the "Book Now" button and any slot-booking
  controls, replacing them with the closed message.
```

---

## Stage 4 — Booking flow (core feature)

```
Build the booking flow end to end:

Backend (/server/routes):
- GET /api/workshops — list active workshops with their upcoming slots
- GET /api/workshops/:id — single workshop detail with all slots
- POST /api/bookings — create a booking (requireAuth). Must check seat
  availability atomically (don't let two people book the last seat at the
  same time — use a transaction with a row lock or a conditional update).
  Increment seatsBooked on the slot. Reject if slot is full.
- GET /api/bookings/me — customer's own bookings (requireAuth)
- GET /api/admin/bookings — all bookings, filterable by workshop/date/status
  (requireAdmin)
- PATCH /api/admin/bookings/:id — update status, e.g. mark attended/no_show
  (requireAdmin)

Frontend:
- /workshops — grid of workshop cards (title, image, category, next
  available slot)
- /workshops/:id — detail page with a list of upcoming slots, each showing
  seats remaining, and a "Book Now" button that opens a confirmation modal
  (number of seats, review contact info) then submits the booking
- /my-bookings — customer's booking history with status badges
- /admin/bookings — table view for admin: workshop, customer, contact,
  seats, status, with inline action buttons to mark attended / no-show

Use React Query (or SWR) for data fetching and cache invalidation after
booking actions.
```

---

## Stage 4B — Order receipts & booking history

```
Add a formal "order" layer on top of bookings, so every booking produces a
receipt and customers can see a clear history of what they've booked.

Backend:
- Add an `orders` table: id, bookingId (FK), orderNumber (human-readable,
  sequential, e.g. "SA-2026-0042"), workshopTitle, slotStartTime,
  seats, pricePerSeat, totalAmount, status enum ('in_progress' |
  'completed' | 'cancelled'), createdAt.
  - 'in_progress' = booked, workshop hasn't happened yet
  - 'completed' = booking's boardingStatus reached 'completed' (Stage 6E),
    OR admin manually marked it complete
  - 'cancelled' = booking was cancelled
  Keep this in sync automatically: when a booking is created, create its
  order as 'in_progress'; when Stage 6E ends a workshop, flip matching
  orders to 'completed'; when a booking is cancelled, flip its order to
  'cancelled'. Do this with a shared helper function called from each of
  those existing routes, not duplicated logic.
- Generate the order at the same moment the booking is created (same
  transaction as Stage 4's POST /api/bookings, so a booking never exists
  without an order).
- GET /api/orders/me (requireAuth) — customer's own orders, newest first,
  filterable by status via query param (?status=in_progress).
- GET /api/orders/:id/receipt (requireAuth, owner or admin) — returns
  structured data for rendering a receipt: order number, date booked,
  workshop details, seats, amount, payment status (pulled from the
  payments table if a cash payment was recorded per Stage 6, otherwise
  "Payment due at workshop"), and admin contact info for questions.
- GET /api/admin/orders (requireAdmin) — all orders, filterable by status/
  workshop/date range, for admin's own overview.

Frontend:
- /my-orders — replaces or sits alongside /my-bookings as the customer's
  main history view. Two clear sections/tabs:
  - "Upcoming" (status = in_progress) — each card shows workshop, date,
    seats, a status chip, and buttons for "View Boarding Pass" (Stage 6B)
    and "View Receipt"
  - "Past" (status = completed or cancelled) — same card style, muted/
    grayed styling to read as historical, "View Receipt" only (no
    boarding pass once it's over)
- A receipt view/modal: styled like a clean order receipt (order number,
  itemized: workshop name x seats x price = total, payment method/status,
  a small brand header with the logo). Add a "Download Receipt" button
  (PDF or PNG export, same approach as the boarding pass download).
- On successful booking, after the boarding pass pop-out (Stage 6B)
  closes, show a brief "Order confirmed — view it anytime in My Orders"
  toast/confirmation rather than a second full modal, to avoid stacking
  two pop-outs on the user right after booking.
- /admin/orders — table mirroring /admin/bookings but at the order level:
  order number, customer, workshop, amount, status, payment status. Useful
  as admin's single "business overview" screen distinct from the day-to-
  day operational views (bookings table, scan screen).
```

---

## Stage 4C — Amount due & payment gateway stub

```
Show payment status clearly on orders, and prepare the codebase for a real
payment gateway later without building one now:

Backend:
- Add to the orders table: `paymentStatus` enum ('unpaid' | 'partially_paid'
  | 'paid'), default 'unpaid', and a derived/computed `amountDue` (totalAmount
  minus the sum of any payments recorded against the order's booking in the
  payments table from Stage 6).
- Whenever a cash payment is recorded (Stage 6's "Record Payment" action),
  recompute the related order's paymentStatus and amountDue right after —
  add a shared helper function for this so it's called from one place, not
  duplicated.
- Include paymentStatus and amountDue in GET /api/orders/me and
  GET /api/orders/:id/receipt responses.
- Create /server/payments/gateway.ts as a small abstraction layer:
  export an async function `createPaymentIntent(order)` that currently
  just returns `{ provider: 'manual', checkoutUrl: null, status: 'not_configured' }`.
  Add a POST /api/orders/:id/pay route (requireAuth, owner only) that calls
  this function and returns its result. This route does nothing real yet —
  it exists so that later, swapping in a real gateway (Stripe, or a UAE-
  specific one like Telr/PayTabs/Ziina) only means implementing this one
  function, not touching order/receipt logic anywhere else.

Frontend:
- On the order card/receipt view (Stage 4B): show "Amount Due: AED
  {{amountDue}}" prominently if unpaid or partially paid, or a "Paid in
  Full" badge if paid.
- Add a "Pay Now" button on unpaid orders that calls POST
  /api/orders/:id/pay. Since it returns `not_configured` for now, show a
  toast/message: "Online payment is coming soon — you can pay by cash at
  the workshop." Keep the button and the call wired up so turning this on
  later is just backend work.
```

---

## Stage 5 — Email confirmations

```
Add booking confirmation notifications, triggered right after a booking is
successfully created in POST /api/bookings:

Email (via Resend):
- Send to the customer's email: workshop name, date/time, location, number
  of seats, a simple booking reference ID.
- Send a separate notification email to the admin's email (from env var
  ADMIN_EMAIL) with the same booking details plus the customer's phone.
- Build both as simple React Email templates if the Resend React Email
  integration is easy to set up, otherwise clean HTML strings — keep them
  on-brand: warm gold/deep teal color accents, "Shivteerth Art" as the
  sender name.

Wrap the email send in try/catch so a notification failure never breaks
the booking response to the user. Add a small NotificationLog table
(bookingId, channel, status, error, sentAt) so I can see what succeeded or
failed from the admin panel later. Use 'email' as the only channel value
for now — the schema should still allow other values (e.g. 'sms',
'whatsapp') so a text-based channel can be added later without a schema
change, but don't build any SMS/WhatsApp sending yet.
```

---

## Stage 6 — Admin: attendance & cash payment records

```
Extend the admin panel:

- /admin/workshops — CRUD for workshops and their slots (create/edit/
  deactivate workshops, add/edit slots with date, time, capacity, location)
- On /admin/bookings, add a "Record Payment" action per booking that opens
  a form: amount, method (default 'cash'), receipt number (auto-suggest
  next sequential number), notes. Saves to the payments table.
- /admin/payments — table of all recorded payments, filterable by date
  range and workshop, with a running total for the selected filter (useful
  for daily cash reconciliation) and CSV export.
- Attendance marking should be one-click from the bookings table
  (Attended / No-show toggle) rather than a separate form.

Guard all of /admin/* routes with the AdminRoute wrapper from Stage 3.
```

---

## Stage 6B — QR boarding pass generation

```
Add a "boarding pass" system to bookings, styled like an airline pass to
match a travel/futuristic theme:

Backend:
- Add a `boardingToken` field to the bookings table: a signed, unguessable
  token (JWT signed with a BOARDING_SECRET env var, payload = bookingId +
  slotId, or an HMAC — your call) generated at booking creation time.
  Never expose the raw bookingId as the scannable value, only this signed
  token — this prevents someone forging a pass by guessing IDs.
- Add a `boardingStatus` enum to bookings: 'not_started' | 'boarded' |
  'completed', default 'not_started'.
- GET /api/bookings/:id/boarding-pass (requireAuth, owner or admin only) —
  returns booking + workshop + slot details needed to render the pass, and
  a QR code image (generate server-side with the `qrcode` npm package,
  encoding a URL like {{CLIENT_URL}}/board/:boardingToken, return as a
  base64 PNG or SVG).

Frontend:
- On /my-bookings, each confirmed booking has a "View Boarding Pass"
  button that opens a modal/pop-out designed like an airline boarding
  pass: workshop name as "destination", date/time as "boarding time",
  location as "gate", customer name, seat count, a perforated-edge visual
  divider, and the QR code prominently on the right side (classic
  boarding-pass split layout). Use the gold/teal/jewel-tone brand palette
  from the landing page, not literal airline blue.
- Add a "Download" button that exports this pass as a PNG or PDF (html-to-
  image or similar — client-side rendering to canvas, then download).
- The same pass should also render right after a successful booking
  (auto-open the pop-out once booking confirms), so the user sees it
  immediately, not just from their bookings list later.
```

---

## Stage 6C — "NOW BOARDING" reminder (scheduled, 1hr before)

```
Add a scheduled job that fires 1 hour before each workshop slot's start
time:

- Add GET /api/internal/send-boarding-reminders — a server route intended
  to be called by a scheduler (not by users). Protect it with a shared
  secret header (CRON_SECRET env var) rather than user auth.
- Logic: find all bookings with status 'confirmed' and boardingStatus
  'not_started' whose slot.startTime is between 55 and 65 minutes from
  now (a window, not an exact minute match, since the scheduler won't
  fire at the exact second). Avoid double-sending — add a
  `reminderSentAt` timestamp column on bookings and skip any that already
  have one.
- For each matching booking, send an email via Resend (SMS is on hold for
  now — see note below):
  Subject: "✈️ Now Boarding — [Workshop Name]"
  Body: workshop name, location ("Gate"), start time ("Boarding time"),
  and a reminder to bring their boarding pass QR (link back to
  /my-orders or attach the QR image inline, same asset used in Stage 6B).
- Set reminderSentAt after a successful send. Log failures to the
  NotificationLog table from Stage 5, don't crash the batch on one
  failure — process all matches even if one send fails.

Also write a short doc comment (or README section) explaining how to wire
this up as a Render Cron Job: schedule "*/5 * * * *" (every 5 min) hitting
this endpoint with the CRON_SECRET header, so the window-based matching
above catches everything reliably even if a run is occasionally missed.

Note: SMS is intentionally skipped for now (UAE Sender ID registration is
on hold / costly). Write the send call as a single `notify(booking,
template)` function internally, so swapping or adding an SMS/WhatsApp
channel later is a one-function change, not a rewrite of this route.
```

---

## Stage 6D — Admin QR scanner + "BOARDING COMPLETE"

```
Build an admin-facing QR scanner for checking people in at the workshop
door, usable on the admin's phone browser (no native app):

Backend:
- POST /api/admin/board (requireAdmin) — accepts a boardingToken, verifies
  the signature/JWT, looks up the booking. Reject if: token invalid,
  booking not 'confirmed', or boardingStatus already 'boarded' or
  'completed' (show a clear "already boarded" response with timestamp of
  first scan, don't silently re-process). On success: set boardingStatus
  to 'boarded', boardedAt to now, also mark the booking's attendance
  status as 'attended' (reuses the Stage 6 attendance field so admin
  doesn't have to mark attendance twice).
- On successful board, log a NotificationLog entry but don't send
  anything externally for now — "BOARDING COMPLETE" is shown live on the
  admin's scanner screen instead (see frontend below), which covers the
  in-the-moment confirmation without needing SMS.

Frontend:
- /admin/scan — a scanner page using the device camera (a library like
  html5-qrcode or @yudiel/react-qr-scanner) that reads the QR, extracts
  the token from the scanned URL, and POSTs to /api/admin/board.
- Show an immediate full-screen result: green check + "BOARDING COMPLETE"
  + customer name + workshop for success, red X + reason for failure/
  already-boarded/invalid, then auto-reset to scan the next person after
  ~2 seconds.
- Add a manual fallback: a search box to look up a booking by customer
  name/phone and board them manually, for cases where the QR won't scan
  (bad lighting, phone dead, etc.)
- Also show a live running count on this screen: "X of Y boarded" for the
  current slot, refreshed after each scan.
```

---

## Stage 6E — "End Workshop" → thank-you email

```
Add a way for admin to formally close out a workshop slot:

- On /admin/bookings or a new /admin/slots/:id view, add an "End Workshop"
  button, only enabled once the slot's scheduled end time has passed (or
  admin can override). Confirm with a dialog before proceeding (this is a
  bulk, irreversible-feeling action).
- POST /api/admin/slots/:id/end (requireAdmin): find all bookings for this
  slot with boardingStatus 'boarded', set boardingStatus to 'completed'.
  For each, send a closing email via Resend:
  Subject: "🙏 Thank You For Traveling With Us"
  Body: "We hope you enjoyed [Workshop Name]! Share your creation with us
  @shivteerthart. See you on your next journey — Shivteerth Art"
  Skip bookings that never boarded (no-shows) — they shouldn't get a
  thank-you note.
- Show a summary after ending: how many boarded, how many completed
  notifications sent successfully vs failed, pulling from
  NotificationLog.

Note: same as Stage 6C — send this through the shared `notify()` function
so an SMS/WhatsApp channel can be added later without touching this route.
```

---

## Stage 7 — Landing page + gallery (theme: matches the flyer)

```
Attached: my two flyer images (Image 1 = logo/hero style reference,
Image 2 = layout/content reference). Match this visual identity, don't
copy the flyer layout literally — this is a scrollable web landing page.

Brand identity to carry through:
- Deep teal (#0d3b3e-ish) as a base with jewel-tone accents: magenta/pink,
  gold, orange, purple — used in watercolor-style gradient blooms/splashes
  behind sections, not flat blocks
- Gold serif display type for headings ("SHIVTEERTH" style), script/italic
  accent font for the tagline "Creating Art. Inspiring Creativity."
  Elegant thin gold divider lines with a small dot or heart motif
- The circular "S" + lotus + paintbrush logo mark — recreate as an SVG or
  ask me for the logo file if you can't reproduce it exactly
- Warm, floral, hand-painted feel — not a generic corporate SaaS look

Build /  (landing page) with these sections:
1. Hero — logo mark, "SHIVTEERTH ART", tagline, a colorful watercolor
   background, CTA buttons ("Browse Workshops", "See Our Work")
2. About — founder photo placeholder + bio blurb (editable copy, use
   Swatee's bio as placeholder text)
3. "For Kids" / "For Women" — two-column feature list matching the flyer's
   bullet points (weekend classes vs creative workshops)
4. Gallery — responsive masonry/grid of photos and short video clips
   pulling from the gallery_items table (GET /api/gallery, public route),
   with a lightbox on click. Support both images and video thumbnails
   that play inline or in a modal.
5. "Why Shivteerth Art" — icon row (small batches, step-by-step guidance,
   quality materials, friendly environment, beginner-friendly)
6. Upcoming workshops preview — 3 cards pulling from GET /api/workshops,
   linking to /workshops
7. Footer — WhatsApp, Instagram, location, contact, matching the dark
   green footer bar from the flyer

Make it fully responsive and add subtle scroll-in animations (Framer
Motion is fine) but keep it lightweight — this needs to load fast on
mobile for people coming from an Instagram bio link.

Also build /admin/gallery — simple upload UI for admin to add photos/
videos to the gallery (store files via {{your preferred storage — e.g.
Cloudinary or S3-compatible bucket}}, save the URL to gallery_items).
```

---

## Stage 8 — Deploy to Render

```
Prepare this project for deployment on Render:

- Add a render.yaml (Blueprint) defining:
  - A web service for /server (Node, build: npm install && npm run build,
    start: npm start)
  - A static site for /client (build: npm run build, publish dir: dist),
    OR serve the built client from Express as static files if I'd rather
    have one single service — set it up as one Express web service serving
    the Vite build output, to keep it to one Render service.
  - Env vars referenced but not hardcoded: DATABASE_URL, BETTER_AUTH_SECRET,
    BETTER_AUTH_URL, RESEND_API_KEY, ADMIN_EMAIL, CLIENT_URL,
    BOARDING_SECRET, CRON_SECRET
  - A second Render Cron Job resource in render.yaml: schedule
    "*/5 * * * *", hitting GET {{server URL}}/api/internal/send-boarding-
    reminders with the CRON_SECRET header (from Stage 6C).
- Make sure CORS and cookie settings work in production (secure cookies,
  correct domain) not just localhost.
- Add a health check route /api/health for Render's health checks.
- Write deployment steps in the README: connecting the Neon DB, setting
  env vars in Render dashboard, running the initial migration + seed
  against production.
```

---

## Notes for you (not for Claude Code)

- Do Stage 1–3 in one sitting, test auth actually works, before touching booking logic.
- Run stages in this order: 1 → 2 → 3 → 3B → 4 → 4B → 4C → 5 → 6 → 6B → 6C → 6D → 6E → 7 → 8. Each one depends on tables/routes from an earlier stage.
- Stage 7 (landing page) can actually be pulled earlier and done in parallel/first if you want something visual to show people sooner — it doesn't depend on Stages 4–6B, only on Stage 1's scaffold and the `gallery_items` table from Stage 2.
- For the logo: your flyer's "S + lotus + paintbrush" mark is a raster image — if you want it crisp on the web, get a vector (SVG/AI) version made, or export a high-res transparent PNG from the original design file rather than having Claude Code try to redraw it from the flyer photo.
- SMS is deliberately out of scope for now. If you add it later (Twilio SMS once UAE Sender ID registration is sorted, or WhatsApp Business API), the only work is implementing the `notify()` function referenced in Stage 6C for a new channel — the booking, reminder, boarding, and end-workshop logic don't need to change.
