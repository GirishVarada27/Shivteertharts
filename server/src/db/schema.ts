import { relations } from 'drizzle-orm'
import {
  boolean,
  index,
  integer,
  numeric,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core'

// ---------------------------------------------------------------------------
// users
//
// This is Better Auth's own user table, not a separate custom table. Better
// Auth's core schema is { id, name, email, emailVerified, image, createdAt,
// updatedAt } — `role` and `phone` below are added the way Better Auth's docs
// recommend: as columns on that same table, then declared in the `betterAuth()`
// config via `user.additionalFields` when auth is wired up, e.g.
//
//   betterAuth({
//     user: {
//       modelName: 'users', // matches the plural table name used here
//       additionalFields: {
//         role: { type: 'string', input: false },
//         phone: { type: 'string', required: false },
//       },
//     },
//   })
//
// `input: false` on role keeps users from self-assigning admin. Better Auth
// generates `id` itself (not a DB default), so it stays plain text.
// ---------------------------------------------------------------------------

export const userRoleEnum = pgEnum('user_role', ['admin', 'customer'])

export const users = pgTable(
  'users',
  {
    id: text('id').primaryKey(),
    name: text('name').notNull(),
    email: text('email').notNull(),
    emailVerified: boolean('email_verified').notNull().default(false),
    image: text('image'),
    role: userRoleEnum('role').notNull().default('customer'),
    phone: text('phone').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    // Better Auth's own generated schema adds $onUpdate here and relies on it
    // (rather than an explicit updatedAt) when it writes to this table.
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (table) => [uniqueIndex('users_email_idx').on(table.email)],
)

// ---------------------------------------------------------------------------
// session / account / verification
//
// Better Auth's own tables, matching what `npx @better-auth/cli generate`
// produces for our config (email+password only, no social providers). Kept
// at their default singular names — only `user` was renamed (to `users`,
// via `user.modelName` in auth.ts) to match this schema's naming convention.
// ---------------------------------------------------------------------------

export const session = pgTable(
  'session',
  {
    id: text('id').primaryKey(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    token: text('token').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
    ipAddress: text('ip_address'),
    userAgent: text('user_agent'),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
  },
  (table) => [
    uniqueIndex('session_token_idx').on(table.token),
    index('session_user_id_idx').on(table.userId),
  ],
)

export const account = pgTable(
  'account',
  {
    id: text('id').primaryKey(),
    accountId: text('account_id').notNull(),
    providerId: text('provider_id').notNull(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    accessToken: text('access_token'),
    refreshToken: text('refresh_token'),
    idToken: text('id_token'),
    accessTokenExpiresAt: timestamp('access_token_expires_at', { withTimezone: true }),
    refreshTokenExpiresAt: timestamp('refresh_token_expires_at', { withTimezone: true }),
    scope: text('scope'),
    password: text('password'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (table) => [index('account_user_id_idx').on(table.userId)],
)

export const verification = pgTable(
  'verification',
  {
    id: text('id').primaryKey(),
    identifier: text('identifier').notNull(),
    value: text('value').notNull(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (table) => [index('verification_identifier_idx').on(table.identifier)],
)

// ---------------------------------------------------------------------------
// workshops
// ---------------------------------------------------------------------------

export const workshopAudienceEnum = pgEnum('workshop_audience', ['kids', 'women', 'all'])
export const workshopStatusEnum = pgEnum('workshop_status', ['draft', 'open', 'closed'])

export const workshops = pgTable('workshops', {
  id: uuid('id').primaryKey().defaultRandom(),
  title: text('title').notNull(),
  description: text('description'),
  category: text('category').notNull(),
  audience: workshopAudienceEnum('audience').notNull(),
  imageUrl: text('image_url'),
  durationMinutes: integer('duration_minutes').notNull(),
  // Nullable: admin sets this before opening booking (see workshop_status).
  price: numeric('price', { precision: 10, scale: 2 }),
  status: workshopStatusEnum('status').notNull().default('draft'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
})

// ---------------------------------------------------------------------------
// workshop_slots
// ---------------------------------------------------------------------------

export const workshopSlots = pgTable('workshop_slots', {
  id: uuid('id').primaryKey().defaultRandom(),
  workshopId: uuid('workshop_id')
    .notNull()
    .references(() => workshops.id, { onDelete: 'cascade' }),
  startTime: timestamp('start_time', { withTimezone: true }).notNull(),
  endTime: timestamp('end_time', { withTimezone: true }).notNull(),
  capacity: integer('capacity').notNull(),
  seatsBooked: integer('seats_booked').notNull().default(0),
  location: text('location'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
})

// ---------------------------------------------------------------------------
// bookings
// ---------------------------------------------------------------------------

export const bookingStatusEnum = pgEnum('booking_status', [
  'confirmed',
  'cancelled',
  'attended',
  'no_show',
])

export const bookingBoardingStatusEnum = pgEnum('booking_boarding_status', [
  'not_started',
  'boarded',
  'completed',
])

export const bookings = pgTable(
  'bookings',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    slotId: uuid('slot_id')
      .notNull()
      .references(() => workshopSlots.id, { onDelete: 'restrict' }),
    // Nullable: guest bookings are allowed — customer* fields always carry the
    // contact info regardless of whether an account exists.
    userId: text('user_id').references(() => users.id, { onDelete: 'set null' }),
    customerName: text('customer_name').notNull(),
    customerEmail: text('customer_email').notNull(),
    customerPhone: text('customer_phone').notNull(),
    numberOfSeats: integer('number_of_seats').notNull().default(1),
    status: bookingStatusEnum('status').notNull().default('confirmed'),
    // Signed JWT (bookingId + slotId, BOARDING_SECRET) — the only scannable
    // value for the boarding pass QR. Never expose the raw id for that
    // purpose, so a pass can't be forged by guessing ids.
    boardingToken: text('boarding_token').notNull(),
    boardingStatus: bookingBoardingStatusEnum('boarding_status').notNull().default('not_started'),
    // Timestamp of the first successful scan at the door — also the value
    // shown back on a duplicate-scan rejection ("already boarded at ...").
    boardedAt: timestamp('boarded_at', { withTimezone: true }),
    // Set once the "now boarding" reminder email sends successfully — the
    // dedupe guard against the cron job re-sending it on the next run.
    reminderSentAt: timestamp('reminder_sent_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex('bookings_boarding_token_idx').on(table.boardingToken)],
)

// ---------------------------------------------------------------------------
// payments
// ---------------------------------------------------------------------------

export const paymentMethodEnum = pgEnum('payment_method', ['cash', 'other'])

export const payments = pgTable('payments', {
  id: uuid('id').primaryKey().defaultRandom(),
  bookingId: uuid('booking_id')
    .notNull()
    .references(() => bookings.id, { onDelete: 'restrict' }),
  amount: numeric('amount', { precision: 10, scale: 2 }).notNull(),
  method: paymentMethodEnum('method').notNull(),
  receiptNumber: text('receipt_number'),
  paidAt: timestamp('paid_at', { withTimezone: true }).notNull().defaultNow(),
  recordedByAdminId: text('recorded_by_admin_id').references(() => users.id, {
    onDelete: 'set null',
  }),
  notes: text('notes'),
})

// ---------------------------------------------------------------------------
// gallery_items
// ---------------------------------------------------------------------------

export const galleryItemTypeEnum = pgEnum('gallery_item_type', ['image', 'video'])

export const galleryItems = pgTable('gallery_items', {
  id: uuid('id').primaryKey().defaultRandom(),
  type: galleryItemTypeEnum('type').notNull(),
  url: text('url').notNull(),
  thumbnailUrl: text('thumbnail_url'),
  caption: text('caption'),
  displayOrder: integer('display_order').notNull().default(0),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
})

// ---------------------------------------------------------------------------
// orders
//
// One order per booking (the checkout/payment wrapper around it) — enforced
// with a unique index on bookingId. workshopTitle/slotStartTime/pricePerSeat
// are snapshotted at order-creation time so historical orders stay accurate
// even if the workshop or slot changes later. Full usage lands in Stage 4B/4C.
// ---------------------------------------------------------------------------

export const orderStatusEnum = pgEnum('order_status', ['in_progress', 'completed', 'cancelled'])
export const orderPaymentStatusEnum = pgEnum('order_payment_status', [
  'unpaid',
  'partially_paid',
  'paid',
])

export const orders = pgTable(
  'orders',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    bookingId: uuid('booking_id')
      .notNull()
      .references(() => bookings.id, { onDelete: 'restrict' }),
    orderNumber: text('order_number').notNull(),
    workshopTitle: text('workshop_title').notNull(),
    slotStartTime: timestamp('slot_start_time', { withTimezone: true }).notNull(),
    seats: integer('seats').notNull(),
    pricePerSeat: numeric('price_per_seat', { precision: 10, scale: 2 }).notNull(),
    totalAmount: numeric('total_amount', { precision: 10, scale: 2 }).notNull(),
    status: orderStatusEnum('status').notNull().default('in_progress'),
    paymentStatus: orderPaymentStatusEnum('payment_status').notNull().default('unpaid'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('orders_order_number_idx').on(table.orderNumber),
    uniqueIndex('orders_booking_id_idx').on(table.bookingId),
  ],
)

// ---------------------------------------------------------------------------
// notification_logs
//
// `channel` is plain text, not an enum — 'email' is the only value sent
// today, but sms/whatsapp can be added later without a migration.
// ---------------------------------------------------------------------------

export const notificationStatusEnum = pgEnum('notification_status', ['sent', 'failed'])

export const notificationLogs = pgTable('notification_logs', {
  id: uuid('id').primaryKey().defaultRandom(),
  bookingId: uuid('booking_id')
    .notNull()
    .references(() => bookings.id, { onDelete: 'cascade' }),
  channel: text('channel').notNull(),
  status: notificationStatusEnum('status').notNull(),
  error: text('error'),
  sentAt: timestamp('sent_at', { withTimezone: true }).notNull().defaultNow(),
})

// ---------------------------------------------------------------------------
// relations
// ---------------------------------------------------------------------------

export const usersRelations = relations(users, ({ many }) => ({
  bookings: many(bookings),
  paymentsRecorded: many(payments),
  sessions: many(session),
  accounts: many(account),
}))

export const sessionRelations = relations(session, ({ one }) => ({
  user: one(users, {
    fields: [session.userId],
    references: [users.id],
  }),
}))

export const accountRelations = relations(account, ({ one }) => ({
  user: one(users, {
    fields: [account.userId],
    references: [users.id],
  }),
}))

export const workshopsRelations = relations(workshops, ({ many }) => ({
  slots: many(workshopSlots),
}))

export const workshopSlotsRelations = relations(workshopSlots, ({ one, many }) => ({
  workshop: one(workshops, {
    fields: [workshopSlots.workshopId],
    references: [workshops.id],
  }),
  bookings: many(bookings),
}))

export const bookingsRelations = relations(bookings, ({ one, many }) => ({
  slot: one(workshopSlots, {
    fields: [bookings.slotId],
    references: [workshopSlots.id],
  }),
  user: one(users, {
    fields: [bookings.userId],
    references: [users.id],
  }),
  payments: many(payments),
  notificationLogs: many(notificationLogs),
  order: one(orders, {
    fields: [bookings.id],
    references: [orders.bookingId],
  }),
}))

export const paymentsRelations = relations(payments, ({ one }) => ({
  booking: one(bookings, {
    fields: [payments.bookingId],
    references: [bookings.id],
  }),
  recordedByAdmin: one(users, {
    fields: [payments.recordedByAdminId],
    references: [users.id],
  }),
}))

export const ordersRelations = relations(orders, ({ one }) => ({
  booking: one(bookings, {
    fields: [orders.bookingId],
    references: [bookings.id],
  }),
}))

export const notificationLogsRelations = relations(notificationLogs, ({ one }) => ({
  booking: one(bookings, {
    fields: [notificationLogs.bookingId],
    references: [bookings.id],
  }),
}))

// ---------------------------------------------------------------------------
// inferred row types
// ---------------------------------------------------------------------------

export type Workshop = typeof workshops.$inferSelect
export type WorkshopSlot = typeof workshopSlots.$inferSelect
export type Booking = typeof bookings.$inferSelect
export type Payment = typeof payments.$inferSelect
export type Order = typeof orders.$inferSelect
export type NotificationLog = typeof notificationLogs.$inferSelect
export type GalleryItem = typeof galleryItems.$inferSelect
