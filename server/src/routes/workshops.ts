import { and, asc, eq, gte, inArray } from 'drizzle-orm'
import { Router } from 'express'
import { db } from '../db/index.js'
import { bookings, workshopAudienceEnum, workshops, workshopSlots, workshopStatusEnum } from '../db/schema.js'
import { setOrderStatusForBooking } from '../lib/orders.js'
import { requireAdmin } from '../middleware/auth.js'
import { sendWorkshopThankYouNotification } from '../notifications/workshopThankYou.js'

export const workshopsRouter = Router()

const VALID_STATUSES = workshopStatusEnum.enumValues
const VALID_AUDIENCES = workshopAudienceEnum.enumValues

function isPriceUnset(price: string | null): boolean {
  return price === null || Number(price) === 0
}

function isValidAudience(value: string): value is (typeof VALID_AUDIENCES)[number] {
  return (VALID_AUDIENCES as readonly string[]).includes(value)
}

// Public — only workshops visible to customers, never 'draft', each with
// its upcoming slots attached (soonest first) for "next available slot".
workshopsRouter.get('/api/workshops', async (_req, res) => {
  const rows = await db.select().from(workshops).where(inArray(workshops.status, ['open', 'closed']))

  if (rows.length === 0) {
    res.json({ workshops: [] })
    return
  }

  const upcomingSlots = await db
    .select()
    .from(workshopSlots)
    .where(
      and(
        inArray(
          workshopSlots.workshopId,
          rows.map((w) => w.id),
        ),
        gte(workshopSlots.startTime, new Date()),
      ),
    )
    .orderBy(asc(workshopSlots.startTime))

  const slotsByWorkshop = new Map<string, typeof upcomingSlots>()
  for (const slot of upcomingSlots) {
    const existing = slotsByWorkshop.get(slot.workshopId)
    if (existing) existing.push(slot)
    else slotsByWorkshop.set(slot.workshopId, [slot])
  }

  res.json({
    workshops: rows.map((workshop) => ({
      ...workshop,
      slots: slotsByWorkshop.get(workshop.id) ?? [],
    })),
  })
})

// Public — single workshop + its slots, only if visible.
workshopsRouter.get('/api/workshops/:id', async (req, res) => {
  const id = String(req.params.id)
  const [workshop] = await db.select().from(workshops).where(eq(workshops.id, id))
  if (!workshop || workshop.status === 'draft') {
    res.status(404).json({ error: 'Workshop not found' })
    return
  }
  const slots = await db
    .select()
    .from(workshopSlots)
    .where(eq(workshopSlots.workshopId, workshop.id))
  res.json({ workshop, slots })
})

// Admin — every workshop regardless of status.
workshopsRouter.get('/api/admin/workshops', requireAdmin, async (_req, res) => {
  const rows = await db.select().from(workshops)
  res.json({ workshops: rows })
})

// Admin — single workshop + all its slots, regardless of status (the public
// GET /api/workshops/:id 404s on 'draft', which the admin edit form needs).
workshopsRouter.get('/api/admin/workshops/:id', requireAdmin, async (req, res) => {
  const id = String(req.params.id)
  const [workshop] = await db.select().from(workshops).where(eq(workshops.id, id))
  if (!workshop) {
    res.status(404).json({ error: 'Workshop not found' })
    return
  }
  const slots = await db
    .select()
    .from(workshopSlots)
    .where(eq(workshopSlots.workshopId, id))
    .orderBy(asc(workshopSlots.startTime))
  res.json({ workshop, slots })
})

// Admin — create a new workshop. Starts as 'draft' with no price, same as
// the default column values — price/status are set afterward via PATCH.
workshopsRouter.post('/api/admin/workshops', requireAdmin, async (req, res) => {
  const { title, description, category, audience, imageUrl, durationMinutes } = req.body as {
    title?: string
    description?: string | null
    category?: string
    audience?: string
    imageUrl?: string | null
    durationMinutes?: number
  }

  if (!title || typeof title !== 'string') {
    res.status(400).json({ error: 'title is required' })
    return
  }
  if (!category || typeof category !== 'string') {
    res.status(400).json({ error: 'category is required' })
    return
  }
  if (!audience || !isValidAudience(audience)) {
    res.status(400).json({ error: `audience must be one of: ${VALID_AUDIENCES.join(', ')}` })
    return
  }
  const duration = Number(durationMinutes)
  if (!Number.isInteger(duration) || duration <= 0) {
    res.status(400).json({ error: 'durationMinutes must be a positive integer' })
    return
  }

  const [created] = await db
    .insert(workshops)
    .values({
      title,
      description: description ?? null,
      category,
      audience,
      imageUrl: imageUrl ?? null,
      durationMinutes: duration,
    })
    .returning()

  res.status(201).json({ workshop: created })
})

// Admin — update any workshop field. Opening for booking (status: 'open')
// still requires a price, checked against whichever price is effective
// after this update (the incoming value, or the existing one if unchanged).
workshopsRouter.patch('/api/admin/workshops/:id', requireAdmin, async (req, res) => {
  const id = String(req.params.id)
  const {
    price,
    status,
    title,
    description,
    category,
    audience,
    imageUrl,
    durationMinutes,
  } = req.body as {
    price?: string | number | null
    status?: string
    title?: string
    description?: string | null
    category?: string
    audience?: string
    imageUrl?: string | null
    durationMinutes?: number
  }

  if (status !== undefined && !VALID_STATUSES.includes(status as (typeof VALID_STATUSES)[number])) {
    res.status(400).json({ error: `Invalid status. Must be one of: ${VALID_STATUSES.join(', ')}` })
    return
  }
  if (audience !== undefined && !isValidAudience(audience)) {
    res.status(400).json({ error: `audience must be one of: ${VALID_AUDIENCES.join(', ')}` })
    return
  }
  if (durationMinutes !== undefined && (!Number.isInteger(durationMinutes) || durationMinutes <= 0)) {
    res.status(400).json({ error: 'durationMinutes must be a positive integer' })
    return
  }
  if (title !== undefined && !title) {
    res.status(400).json({ error: 'title cannot be empty' })
    return
  }
  if (category !== undefined && !category) {
    res.status(400).json({ error: 'category cannot be empty' })
    return
  }

  const [existing] = await db.select().from(workshops).where(eq(workshops.id, id))
  if (!existing) {
    res.status(404).json({ error: 'Workshop not found' })
    return
  }

  const nextPrice = price !== undefined ? (price === null ? null : String(price)) : existing.price

  if (status === 'open' && isPriceUnset(nextPrice)) {
    res.status(400).json({ error: 'Set a price before opening for booking' })
    return
  }

  const updates: Partial<typeof workshops.$inferInsert> = {}
  if (price !== undefined) updates.price = nextPrice
  if (status !== undefined) updates.status = status as (typeof VALID_STATUSES)[number]
  if (title !== undefined) updates.title = title
  if (description !== undefined) updates.description = description
  if (category !== undefined) updates.category = category
  if (audience !== undefined) updates.audience = audience as (typeof VALID_AUDIENCES)[number]
  if (imageUrl !== undefined) updates.imageUrl = imageUrl
  if (durationMinutes !== undefined) updates.durationMinutes = durationMinutes

  if (Object.keys(updates).length === 0) {
    res.status(400).json({ error: 'Nothing to update' })
    return
  }

  const [updated] = await db.update(workshops).set(updates).where(eq(workshops.id, id)).returning()

  res.json({ workshop: updated })
})

// Admin — add a slot to a workshop.
workshopsRouter.post('/api/admin/workshops/:workshopId/slots', requireAdmin, async (req, res) => {
  const workshopId = String(req.params.workshopId)
  const { startTime, endTime, capacity, location } = req.body as {
    startTime?: string
    endTime?: string
    capacity?: number
    location?: string | null
  }

  const [workshop] = await db.select().from(workshops).where(eq(workshops.id, workshopId))
  if (!workshop) {
    res.status(404).json({ error: 'Workshop not found' })
    return
  }

  const start = startTime ? new Date(startTime) : null
  const end = endTime ? new Date(endTime) : null
  if (!start || Number.isNaN(start.getTime())) {
    res.status(400).json({ error: 'startTime is required and must be a valid date' })
    return
  }
  if (!end || Number.isNaN(end.getTime())) {
    res.status(400).json({ error: 'endTime is required and must be a valid date' })
    return
  }
  if (end <= start) {
    res.status(400).json({ error: 'endTime must be after startTime' })
    return
  }
  if (!Number.isInteger(capacity) || (capacity as number) <= 0) {
    res.status(400).json({ error: 'capacity must be a positive integer' })
    return
  }

  const [created] = await db
    .insert(workshopSlots)
    .values({
      workshopId,
      startTime: start,
      endTime: end,
      capacity: capacity as number,
      location: location ?? null,
    })
    .returning()

  res.status(201).json({ slot: created })
})

// Admin — edit a slot. Capacity can't be lowered below seats already booked.
workshopsRouter.patch('/api/admin/slots/:id', requireAdmin, async (req, res) => {
  const id = String(req.params.id)
  const { startTime, endTime, capacity, location } = req.body as {
    startTime?: string
    endTime?: string
    capacity?: number
    location?: string | null
  }

  const [existing] = await db.select().from(workshopSlots).where(eq(workshopSlots.id, id))
  if (!existing) {
    res.status(404).json({ error: 'Slot not found' })
    return
  }

  const updates: Partial<typeof workshopSlots.$inferInsert> = {}

  if (startTime !== undefined) {
    const start = new Date(startTime)
    if (Number.isNaN(start.getTime())) {
      res.status(400).json({ error: 'startTime must be a valid date' })
      return
    }
    updates.startTime = start
  }
  if (endTime !== undefined) {
    const end = new Date(endTime)
    if (Number.isNaN(end.getTime())) {
      res.status(400).json({ error: 'endTime must be a valid date' })
      return
    }
    updates.endTime = end
  }
  if (updates.startTime && updates.endTime && updates.endTime <= updates.startTime) {
    res.status(400).json({ error: 'endTime must be after startTime' })
    return
  }
  if (capacity !== undefined) {
    if (!Number.isInteger(capacity) || capacity <= 0) {
      res.status(400).json({ error: 'capacity must be a positive integer' })
      return
    }
    if (capacity < existing.seatsBooked) {
      res.status(400).json({
        error: `capacity can't be less than the ${existing.seatsBooked} seats already booked`,
      })
      return
    }
    updates.capacity = capacity
  }
  if (location !== undefined) updates.location = location

  if (Object.keys(updates).length === 0) {
    res.status(400).json({ error: 'Nothing to update' })
    return
  }

  const [updated] = await db
    .update(workshopSlots)
    .set(updates)
    .where(eq(workshopSlots.id, id))
    .returning()

  res.json({ slot: updated })
})

// Admin — single slot + workshop title, for the end-workshop page.
workshopsRouter.get('/api/admin/slots/:id', requireAdmin, async (req, res) => {
  const id = String(req.params.id)

  const [row] = await db
    .select({ slot: workshopSlots, workshopTitle: workshops.title })
    .from(workshopSlots)
    .innerJoin(workshops, eq(workshopSlots.workshopId, workshops.id))
    .where(eq(workshopSlots.id, id))

  if (!row) {
    res.status(404).json({ error: 'Slot not found' })
    return
  }

  res.json({ slot: row.slot, workshopTitle: row.workshopTitle })
})

// Admin — formally end a slot. Every 'boarded' booking becomes 'completed'
// (boardingStatus); its order syncs to 'completed' via the same shared
// helper used for booking cancellations (setOrderStatusForBooking), so
// there's one place that ever writes an order's status, not two. Bookings
// that never boarded (no-shows, or just not scanned) are left untouched —
// no thank-you note for someone who didn't show up. Whether "end" is even
// allowed yet (slot's end time passed, or an admin override) is a
// frontend-only gate — this route trusts whoever is already requireAdmin.
workshopsRouter.post('/api/admin/slots/:id/end', requireAdmin, async (req, res) => {
  const id = String(req.params.id)

  const [slotRow] = await db
    .select({ slot: workshopSlots, workshopTitle: workshops.title })
    .from(workshopSlots)
    .innerJoin(workshops, eq(workshopSlots.workshopId, workshops.id))
    .where(eq(workshopSlots.id, id))

  if (!slotRow) {
    res.status(404).json({ error: 'Slot not found' })
    return
  }

  const boardedBookings = await db
    .select()
    .from(bookings)
    .where(and(eq(bookings.slotId, id), eq(bookings.boardingStatus, 'boarded')))

  if (boardedBookings.length > 0) {
    await db.transaction(async (tx) => {
      await tx
        .update(bookings)
        .set({ boardingStatus: 'completed' })
        .where(and(eq(bookings.slotId, id), eq(bookings.boardingStatus, 'boarded')))

      for (const booking of boardedBookings) {
        await setOrderStatusForBooking(tx, booking.id, 'completed')
      }
    })
  }

  // Outside the transaction — email delivery is external I/O, same reasoning
  // as every other notification send in this codebase.
  let notificationsSent = 0
  let notificationsFailed = 0
  for (const booking of boardedBookings) {
    const ok = await sendWorkshopThankYouNotification({
      booking,
      workshop: { title: slotRow.workshopTitle },
    })
    if (ok) notificationsSent++
    else notificationsFailed++
  }

  res.json({
    slotId: id,
    boarded: boardedBookings.length,
    notificationsSent,
    notificationsFailed,
  })
})
