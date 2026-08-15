import { randomUUID } from 'node:crypto'
import { and, desc, eq, gte, lte, sql } from 'drizzle-orm'
import { Router } from 'express'
import { db } from '../db/index.js'
import { bookings, bookingStatusEnum, workshopSlots, workshops } from '../db/schema.js'
import { generateBoardingQrDataUrl } from '../lib/boardingQr.js'
import { signBoardingToken } from '../lib/boardingToken.js'
import { createOrderForBooking, setOrderStatusForBooking } from '../lib/orders.js'
import { requireAdmin, requireAuth } from '../middleware/auth.js'
import { sendBookingConfirmationNotifications } from '../notifications/bookingConfirmation.js'

export const bookingsRouter = Router()

const VALID_BOOKING_STATUSES = bookingStatusEnum.enumValues

class HttpError extends Error {
  status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

function isValidBookingStatus(value: string): value is (typeof VALID_BOOKING_STATUSES)[number] {
  return (VALID_BOOKING_STATUSES as readonly string[]).includes(value)
}

// Customer — create a booking. Atomic seat check via a transaction + a
// conditional UPDATE (seatsBooked + n <= capacity), so two concurrent
// requests can't both succeed for the last seat.
bookingsRouter.post('/api/bookings', requireAuth, async (req, res) => {
  const { slotId, numberOfSeats } = req.body as { slotId?: string; numberOfSeats?: number }

  if (!slotId || typeof slotId !== 'string') {
    res.status(400).json({ error: 'slotId is required' })
    return
  }
  const seats = Number(numberOfSeats)
  if (!Number.isInteger(seats) || seats < 1) {
    res.status(400).json({ error: 'numberOfSeats must be a positive integer' })
    return
  }

  try {
    const result = await db.transaction(async (tx) => {
      const [slot] = await tx.select().from(workshopSlots).where(eq(workshopSlots.id, slotId))
      if (!slot) {
        throw new HttpError(404, 'Slot not found')
      }

      const [workshop] = await tx.select().from(workshops).where(eq(workshops.id, slot.workshopId))
      if (!workshop || workshop.status !== 'open') {
        throw new HttpError(400, 'This workshop is no longer accepting bookings.')
      }

      const [updatedSlot] = await tx
        .update(workshopSlots)
        .set({ seatsBooked: sql`${workshopSlots.seatsBooked} + ${seats}` })
        .where(
          and(
            eq(workshopSlots.id, slotId),
            sql`${workshopSlots.seatsBooked} + ${seats} <= ${workshopSlots.capacity}`,
          ),
        )
        .returning()

      if (!updatedSlot) {
        throw new HttpError(400, 'Not enough seats available for this slot.')
      }

      // Generated up front (rather than reading back the DB default) so the
      // boarding token — which embeds the id — can be signed in this same
      // insert instead of a separate insert-then-update.
      const bookingId = randomUUID()
      const boardingToken = signBoardingToken({ bookingId, slotId })

      const [newBooking] = await tx
        .insert(bookings)
        .values({
          id: bookingId,
          slotId,
          userId: req.user!.id,
          customerName: req.user!.name,
          customerEmail: req.user!.email,
          customerPhone: req.user!.phone,
          numberOfSeats: seats,
          status: 'confirmed',
          boardingToken,
        })
        .returning()

      // Same transaction — a booking should never exist without its order.
      const order = await createOrderForBooking(tx, {
        bookingId: newBooking.id,
        workshop,
        slot,
        seats,
      })

      return { booking: newBooking, order, workshop, slot }
    })

    // Outside the transaction — email delivery is external I/O and a
    // notification failure must never roll back a real booking or block
    // the response beyond the (awaited, try/caught-inside) send itself.
    await sendBookingConfirmationNotifications({
      booking: result.booking,
      workshop: result.workshop,
      slot: result.slot,
    })

    res.status(201).json({ booking: result.booking, order: result.order })
  } catch (err) {
    if (err instanceof HttpError) {
      res.status(err.status).json({ error: err.message })
      return
    }
    throw err
  }
})

// Customer — own booking history, newest first.
bookingsRouter.get('/api/bookings/me', requireAuth, async (req, res) => {
  const rows = await db
    .select({
      booking: bookings,
      slot: workshopSlots,
      workshopTitle: workshops.title,
    })
    .from(bookings)
    .innerJoin(workshopSlots, eq(bookings.slotId, workshopSlots.id))
    .innerJoin(workshops, eq(workshopSlots.workshopId, workshops.id))
    .where(eq(bookings.userId, req.user!.id))
    .orderBy(desc(bookings.createdAt))

  res.json({ bookings: rows })
})

// Owner or admin — boarding pass data + a QR code (base64 PNG) encoding
// {CLIENT_URL}/board/:boardingToken. The raw token isn't included in the
// response — the QR image is the only place it appears.
bookingsRouter.get('/api/bookings/:id/boarding-pass', requireAuth, async (req, res) => {
  const id = String(req.params.id)

  const [row] = await db
    .select({
      booking: bookings,
      slot: workshopSlots,
      workshopTitle: workshops.title,
    })
    .from(bookings)
    .innerJoin(workshopSlots, eq(bookings.slotId, workshopSlots.id))
    .innerJoin(workshops, eq(workshopSlots.workshopId, workshops.id))
    .where(eq(bookings.id, id))

  if (!row) {
    res.status(404).json({ error: 'Booking not found' })
    return
  }

  const isOwner = row.booking.userId === req.user!.id
  const isAdmin = req.user!.role === 'admin'
  if (!isOwner && !isAdmin) {
    res.status(403).json({ error: 'Forbidden' })
    return
  }

  const qrCodeDataUrl = await generateBoardingQrDataUrl(row.booking.boardingToken)

  res.json({
    booking: {
      id: row.booking.id,
      customerName: row.booking.customerName,
      numberOfSeats: row.booking.numberOfSeats,
      status: row.booking.status,
      boardingStatus: row.booking.boardingStatus,
    },
    workshop: { title: row.workshopTitle },
    slot: {
      startTime: row.slot.startTime,
      endTime: row.slot.endTime,
      location: row.slot.location,
    },
    qrCodeDataUrl,
  })
})

// Admin — all bookings, filterable by workshopId / date (YYYY-MM-DD) / status.
bookingsRouter.get('/api/admin/bookings', requireAdmin, async (req, res) => {
  const { workshopId, date, status } = req.query as {
    workshopId?: string
    date?: string
    status?: string
  }

  if (status !== undefined && !isValidBookingStatus(status)) {
    res.status(400).json({ error: `Invalid status. Must be one of: ${VALID_BOOKING_STATUSES.join(', ')}` })
    return
  }

  const conditions = []
  if (workshopId) conditions.push(eq(workshopSlots.workshopId, workshopId))
  if (status) conditions.push(eq(bookings.status, status))
  if (date) {
    const dayStart = new Date(`${date}T00:00:00`)
    const dayEnd = new Date(`${date}T23:59:59.999`)
    if (Number.isNaN(dayStart.getTime())) {
      res.status(400).json({ error: 'Invalid date, expected YYYY-MM-DD' })
      return
    }
    conditions.push(gte(workshopSlots.startTime, dayStart))
    conditions.push(lte(workshopSlots.startTime, dayEnd))
  }

  const rows = await db
    .select({
      booking: bookings,
      slot: workshopSlots,
      workshopTitle: workshops.title,
    })
    .from(bookings)
    .innerJoin(workshopSlots, eq(bookings.slotId, workshopSlots.id))
    .innerJoin(workshops, eq(workshopSlots.workshopId, workshops.id))
    .where(conditions.length > 0 ? and(...conditions) : undefined)
    .orderBy(desc(bookings.createdAt))

  res.json({ bookings: rows })
})

// Admin — update a booking's status (e.g. mark attended/no_show). Releases
// the held seat back to the slot when a confirmed booking is cancelled.
bookingsRouter.patch('/api/admin/bookings/:id', requireAdmin, async (req, res) => {
  const id = String(req.params.id)
  const { status } = req.body as { status?: string }

  if (!status || !isValidBookingStatus(status)) {
    res.status(400).json({ error: `status must be one of: ${VALID_BOOKING_STATUSES.join(', ')}` })
    return
  }

  try {
    const updated = await db.transaction(async (tx) => {
      const [existing] = await tx.select().from(bookings).where(eq(bookings.id, id))
      if (!existing) {
        throw new HttpError(404, 'Booking not found')
      }

      if (existing.status === 'confirmed' && status === 'cancelled') {
        await tx
          .update(workshopSlots)
          .set({
            seatsBooked: sql`greatest(${workshopSlots.seatsBooked} - ${existing.numberOfSeats}, 0)`,
          })
          .where(eq(workshopSlots.id, existing.slotId))

        await setOrderStatusForBooking(tx, existing.id, 'cancelled')
      }

      const [row] = await tx.update(bookings).set({ status }).where(eq(bookings.id, id)).returning()
      return row
    })

    res.json({ booking: updated })
  } catch (err) {
    if (err instanceof HttpError) {
      res.status(err.status).json({ error: err.message })
      return
    }
    throw err
  }
})
