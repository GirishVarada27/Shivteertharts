import { and, desc, eq, gte, lte, sql } from 'drizzle-orm'
import { Router } from 'express'
import { db } from '../db/index.js'
import { bookings, paymentMethodEnum, payments, workshopSlots, workshops } from '../db/schema.js'
import { recomputeOrderPaymentStatus } from '../lib/orders.js'
import { requireAdmin } from '../middleware/auth.js'

export const paymentsRouter = Router()

const VALID_METHODS = paymentMethodEnum.enumValues
const RECEIPT_PREFIX = 'RCPT'

function isValidMethod(value: string): value is (typeof VALID_METHODS)[number] {
  return (VALID_METHODS as readonly string[]).includes(value)
}

// Admin — all payments, filterable by workshopId / paidAt date range (from,
// to — ISO dates), joined with booking/workshop for display. Frontend sums
// the returned rows for the running total, so no separate total field here.
paymentsRouter.get('/api/admin/payments', requireAdmin, async (req, res) => {
  const { workshopId, from, to } = req.query as {
    workshopId?: string
    from?: string
    to?: string
  }

  const conditions = []
  if (workshopId) conditions.push(eq(workshopSlots.workshopId, workshopId))
  if (from) {
    const fromDate = new Date(from)
    if (Number.isNaN(fromDate.getTime())) {
      res.status(400).json({ error: 'Invalid from date' })
      return
    }
    conditions.push(gte(payments.paidAt, fromDate))
  }
  if (to) {
    const toDate = new Date(to)
    if (Number.isNaN(toDate.getTime())) {
      res.status(400).json({ error: 'Invalid to date' })
      return
    }
    conditions.push(lte(payments.paidAt, toDate))
  }

  const rows = await db
    .select({
      payment: payments,
      customerName: bookings.customerName,
      workshopTitle: workshops.title,
    })
    .from(payments)
    .innerJoin(bookings, eq(payments.bookingId, bookings.id))
    .innerJoin(workshopSlots, eq(bookings.slotId, workshopSlots.id))
    .innerJoin(workshops, eq(workshopSlots.workshopId, workshops.id))
    .where(conditions.length > 0 ? and(...conditions) : undefined)
    .orderBy(desc(payments.paidAt))

  res.json({ payments: rows })
})

// Admin — suggests the next sequential receipt number for the "Record
// Payment" form. Just a suggestion (no uniqueness enforced on receiptNumber)
// — the admin can still override it.
paymentsRouter.get('/api/admin/payments/next-receipt-number', requireAdmin, async (_req, res) => {
  const [{ count }] = await db.execute<{ count: string }>(
    sql`select count(*) as count from ${payments}`,
  )
  const next = Number(count) + 1
  res.json({ receiptNumber: `${RECEIPT_PREFIX}-${String(next).padStart(4, '0')}` })
})

// Admin — record a payment against a booking (Stage 6's "Record Payment"
// action; this is the minimal write path, not the full admin UI). Recomputes
// the booking's order's paymentStatus in the same transaction via the
// shared helper, so it's never recomputed ad hoc elsewhere.
paymentsRouter.post('/api/admin/payments', requireAdmin, async (req, res) => {
  const { bookingId, amount, method, receiptNumber, notes } = req.body as {
    bookingId?: string
    amount?: number | string
    method?: string
    receiptNumber?: string
    notes?: string
  }

  if (!bookingId || typeof bookingId !== 'string') {
    res.status(400).json({ error: 'bookingId is required' })
    return
  }
  const amountNumber = Number(amount)
  if (!Number.isFinite(amountNumber) || amountNumber <= 0) {
    res.status(400).json({ error: 'amount must be a positive number' })
    return
  }
  if (!method || !isValidMethod(method)) {
    res.status(400).json({ error: `method must be one of: ${VALID_METHODS.join(', ')}` })
    return
  }

  const result = await db.transaction(async (tx) => {
    const [booking] = await tx.select().from(bookings).where(eq(bookings.id, bookingId))
    if (!booking) {
      return null
    }

    const [payment] = await tx
      .insert(payments)
      .values({
        bookingId,
        amount: amountNumber.toFixed(2),
        method,
        receiptNumber: receiptNumber ?? null,
        recordedByAdminId: req.user!.id,
        notes: notes ?? null,
      })
      .returning()

    const order = await recomputeOrderPaymentStatus(tx, bookingId)

    return { payment, order }
  })

  if (!result) {
    res.status(404).json({ error: 'Booking not found' })
    return
  }

  res.status(201).json(result)
})
