import { and, desc, eq, gte, inArray, lte } from 'drizzle-orm'
import { Router } from 'express'
import { db } from '../db/index.js'
import { bookings, orderStatusEnum, orders, payments, workshopSlots } from '../db/schema.js'
import { computeAmountDue } from '../lib/orders.js'
import { requireAdmin, requireAuth } from '../middleware/auth.js'
import { createPaymentIntent } from '../payments/gateway.js'

export const ordersRouter = Router()

const VALID_ORDER_STATUSES = orderStatusEnum.enumValues

function isValidOrderStatus(value: string): value is (typeof VALID_ORDER_STATUSES)[number] {
  return (VALID_ORDER_STATUSES as readonly string[]).includes(value)
}

// Customer — own orders, newest first, optional ?status= filter.
ordersRouter.get('/api/orders/me', requireAuth, async (req, res) => {
  const { status } = req.query as { status?: string }
  if (status !== undefined && !isValidOrderStatus(status)) {
    res.status(400).json({ error: `Invalid status. Must be one of: ${VALID_ORDER_STATUSES.join(', ')}` })
    return
  }

  const conditions = [eq(bookings.userId, req.user!.id)]
  if (status) conditions.push(eq(orders.status, status))

  const rows = await db
    .select({ order: orders })
    .from(orders)
    .innerJoin(bookings, eq(orders.bookingId, bookings.id))
    .where(and(...conditions))
    .orderBy(desc(orders.createdAt))

  const orderList = rows.map((r) => r.order)
  if (orderList.length === 0) {
    res.json({ orders: [] })
    return
  }

  const paymentRows = await db
    .select()
    .from(payments)
    .where(
      inArray(
        payments.bookingId,
        orderList.map((o) => o.bookingId),
      ),
    )
  const paidByBooking = new Map<string, number>()
  for (const p of paymentRows) {
    paidByBooking.set(p.bookingId, (paidByBooking.get(p.bookingId) ?? 0) + Number(p.amount))
  }

  res.json({
    orders: orderList.map((order) => ({
      ...order,
      amountDue: computeAmountDue(order.totalAmount, paidByBooking.get(order.bookingId) ?? 0),
    })),
  })
})

// Receipt data — owner or admin only.
ordersRouter.get('/api/orders/:id/receipt', requireAuth, async (req, res) => {
  const id = String(req.params.id)

  const [row] = await db
    .select({ order: orders, booking: bookings })
    .from(orders)
    .innerJoin(bookings, eq(orders.bookingId, bookings.id))
    .where(eq(orders.id, id))

  if (!row) {
    res.status(404).json({ error: 'Order not found' })
    return
  }

  const isOwner = row.booking.userId === req.user!.id
  const isAdmin = req.user!.role === 'admin'
  if (!isOwner && !isAdmin) {
    res.status(403).json({ error: 'Forbidden' })
    return
  }

  const paymentRows = await db.select().from(payments).where(eq(payments.bookingId, row.booking.id))
  const totalPaid = paymentRows.reduce((sum, p) => sum + Number(p.amount), 0)
  const mostRecentPayment = paymentRows.sort(
    (a, b) => new Date(b.paidAt).getTime() - new Date(a.paidAt).getTime(),
  )[0]

  res.json({
    orderNumber: row.order.orderNumber,
    dateBooked: row.order.createdAt,
    status: row.order.status,
    workshop: {
      title: row.order.workshopTitle,
      slotStartTime: row.order.slotStartTime,
    },
    seats: row.order.seats,
    pricePerSeat: row.order.pricePerSeat,
    totalAmount: row.order.totalAmount,
    paymentStatus: row.order.paymentStatus,
    amountDue: computeAmountDue(row.order.totalAmount, totalPaid),
    customer: {
      name: row.booking.customerName,
      email: row.booking.customerEmail,
      phone: row.booking.customerPhone,
    },
    payment: mostRecentPayment
      ? {
          recorded: true,
          method: mostRecentPayment.method,
          amountPaid: totalPaid.toFixed(2),
          paidAt: mostRecentPayment.paidAt,
          receiptNumber: mostRecentPayment.receiptNumber,
        }
      : {
          recorded: false,
          message: 'Payment due at workshop',
        },
    adminContact: {
      email: process.env.ADMIN_EMAIL ?? null,
      phone: process.env.ADMIN_PHONE ?? null,
    },
  })
})

// Admin — all orders, filterable by status / workshopId / date range
// (from, to — ISO dates matched against the order's snapshotted slotStartTime).
ordersRouter.get('/api/admin/orders', requireAdmin, async (req, res) => {
  const { status, workshopId, from, to } = req.query as {
    status?: string
    workshopId?: string
    from?: string
    to?: string
  }

  if (status !== undefined && !isValidOrderStatus(status)) {
    res.status(400).json({ error: `Invalid status. Must be one of: ${VALID_ORDER_STATUSES.join(', ')}` })
    return
  }

  const conditions = []
  if (status) conditions.push(eq(orders.status, status))
  if (workshopId) conditions.push(eq(workshopSlots.workshopId, workshopId))
  if (from) {
    const fromDate = new Date(from)
    if (Number.isNaN(fromDate.getTime())) {
      res.status(400).json({ error: 'Invalid from date' })
      return
    }
    conditions.push(gte(orders.slotStartTime, fromDate))
  }
  if (to) {
    const toDate = new Date(to)
    if (Number.isNaN(toDate.getTime())) {
      res.status(400).json({ error: 'Invalid to date' })
      return
    }
    conditions.push(lte(orders.slotStartTime, toDate))
  }

  const rows = await db
    .select({ order: orders, customerName: bookings.customerName })
    .from(orders)
    .innerJoin(bookings, eq(orders.bookingId, bookings.id))
    .innerJoin(workshopSlots, eq(bookings.slotId, workshopSlots.id))
    .where(conditions.length > 0 ? and(...conditions) : undefined)
    .orderBy(desc(orders.createdAt))

  res.json({ orders: rows })
})

// Admin — manual status override. Stage 6E's "end workshop" flow will
// eventually call setOrderStatusForBooking directly for the automatic path;
// this route covers the brief's "OR admin manually marked it complete".
ordersRouter.patch('/api/admin/orders/:id', requireAdmin, async (req, res) => {
  const id = String(req.params.id)
  const { status } = req.body as { status?: string }

  if (!status || !isValidOrderStatus(status)) {
    res.status(400).json({ error: `status must be one of: ${VALID_ORDER_STATUSES.join(', ')}` })
    return
  }

  const [updated] = await db.update(orders).set({ status }).where(eq(orders.id, id)).returning()
  if (!updated) {
    res.status(404).json({ error: 'Order not found' })
    return
  }

  res.json({ order: updated })
})

// Customer — owner only. Doesn't do anything real yet (createPaymentIntent
// is a stub); exists so wiring in a real gateway later is backend-only work.
ordersRouter.post('/api/orders/:id/pay', requireAuth, async (req, res) => {
  const id = String(req.params.id)

  const [row] = await db
    .select({ order: orders, booking: bookings })
    .from(orders)
    .innerJoin(bookings, eq(orders.bookingId, bookings.id))
    .where(eq(orders.id, id))

  if (!row) {
    res.status(404).json({ error: 'Order not found' })
    return
  }
  if (row.booking.userId !== req.user!.id) {
    res.status(403).json({ error: 'Forbidden' })
    return
  }

  const intent = await createPaymentIntent(row.order)
  res.json(intent)
})
