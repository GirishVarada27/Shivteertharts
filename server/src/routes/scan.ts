import { and, asc, eq, ilike, inArray, or } from 'drizzle-orm'
import { Router } from 'express'
import { db } from '../db/index.js'
import { bookings, notificationLogs, workshopSlots, workshops } from '../db/schema.js'
import { verifyBoardingToken } from '../lib/boardingToken.js'
import { requireAdmin } from '../middleware/auth.js'

export const scanRouter = Router()

// Admin — scan (or manually submit) a boarding token at the door.
scanRouter.post('/api/admin/board', requireAdmin, async (req, res) => {
  const { boardingToken } = req.body as { boardingToken?: string }

  if (!boardingToken || typeof boardingToken !== 'string') {
    res.status(400).json({ error: 'boardingToken is required' })
    return
  }

  const payload = verifyBoardingToken(boardingToken)
  if (!payload) {
    res.status(400).json({ error: 'Invalid boarding pass' })
    return
  }

  const [row] = await db
    .select({ booking: bookings, workshopTitle: workshops.title })
    .from(bookings)
    .innerJoin(workshopSlots, eq(bookings.slotId, workshopSlots.id))
    .innerJoin(workshops, eq(workshopSlots.workshopId, workshops.id))
    .where(eq(bookings.id, payload.bookingId))

  if (!row) {
    res.status(404).json({ error: 'Booking not found' })
    return
  }

  // Checked before the status check below: a successful board flips status
  // to 'attended', so a re-scan must hit this specific, timestamped
  // rejection rather than the generic "not confirmed" one it would
  // otherwise match first.
  if (row.booking.boardingStatus === 'boarded' || row.booking.boardingStatus === 'completed') {
    res.status(409).json({
      error: 'Already boarded',
      customerName: row.booking.customerName,
      workshopTitle: row.workshopTitle,
      boardedAt: row.booking.boardedAt,
    })
    return
  }

  if (row.booking.status !== 'confirmed') {
    res.status(400).json({ error: `This booking is ${row.booking.status}, not confirmed.` })
    return
  }

  const [updated] = await db
    .update(bookings)
    .set({ boardingStatus: 'boarded', boardedAt: new Date(), status: 'attended' })
    .where(eq(bookings.id, row.booking.id))
    .returning()

  // No external send — "BOARDING COMPLETE" is shown live on the scanner
  // screen instead. Logged anyway so the audit trail covers every boarding
  // event alongside the email/sms channels.
  await db.insert(notificationLogs).values({
    bookingId: updated.id,
    channel: 'boarding_scan',
    status: 'sent',
  })

  res.json({
    booking: {
      id: updated.id,
      customerName: updated.customerName,
      numberOfSeats: updated.numberOfSeats,
      boardingStatus: updated.boardingStatus,
      boardedAt: updated.boardedAt,
    },
    workshop: { title: row.workshopTitle },
  })
})

// Admin — manual fallback: search confirmed bookings by customer name or
// phone, for when a QR won't scan. Includes boardingToken so the "Board"
// button in the UI can submit it through the exact same POST /api/admin/board
// flow — no separate boarding code path to maintain.
scanRouter.get('/api/admin/bookings/search', requireAdmin, async (req, res) => {
  const { q } = req.query as { q?: string }
  const query = (q ?? '').trim()

  if (query.length < 2) {
    res.json({ bookings: [] })
    return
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
    .where(
      and(
        eq(bookings.status, 'confirmed'),
        or(ilike(bookings.customerName, `%${query}%`), ilike(bookings.customerPhone, `%${query}%`)),
      ),
    )
    .orderBy(asc(workshopSlots.startTime))
    .limit(20)

  res.json({
    bookings: rows.map((r) => ({
      id: r.booking.id,
      customerName: r.booking.customerName,
      customerPhone: r.booking.customerPhone,
      numberOfSeats: r.booking.numberOfSeats,
      boardingStatus: r.booking.boardingStatus,
      boardingToken: r.booking.boardingToken,
      workshopTitle: r.workshopTitle,
      slotStartTime: r.slot.startTime,
    })),
  })
})

// Admin — running "X of Y boarded" count for a slot. Y is the slot's
// seatsBooked (already the total confirmed seats — cancellations already
// decrement it, boarding doesn't touch it), X sums seats from bookings
// that have boarded.
scanRouter.get('/api/admin/slots/:slotId/boarding-count', requireAdmin, async (req, res) => {
  const slotId = String(req.params.slotId)

  const [slot] = await db.select().from(workshopSlots).where(eq(workshopSlots.id, slotId))
  if (!slot) {
    res.status(404).json({ error: 'Slot not found' })
    return
  }

  const boardedRows = await db
    .select({ numberOfSeats: bookings.numberOfSeats })
    .from(bookings)
    .where(and(eq(bookings.slotId, slotId), inArray(bookings.boardingStatus, ['boarded', 'completed'])))

  const boarded = boardedRows.reduce((sum, r) => sum + r.numberOfSeats, 0)

  res.json({ boarded, total: slot.seatsBooked })
})
