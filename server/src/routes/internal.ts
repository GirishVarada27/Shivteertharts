import { createHash, timingSafeEqual } from 'node:crypto'
import { and, eq, gte, isNull, lte } from 'drizzle-orm'
import { Router } from 'express'
import { db } from '../db/index.js'
import { bookings, workshopSlots, workshops } from '../db/schema.js'
import { sendBoardingReminderNotification } from '../notifications/boardingReminder.js'

export const internalRouter = Router()

const REMINDER_WINDOW_MIN_MINUTES = 55
const REMINDER_WINDOW_MAX_MINUTES = 65

// Hashes both sides before comparing so a length mismatch can't short-circuit
// the check (Node's timingSafeEqual throws on differing-length buffers, so
// comparing raw strings directly isn't safe here).
function safeEqualStrings(a: string, b: string): boolean {
  const hashA = createHash('sha256').update(a).digest()
  const hashB = createHash('sha256').update(b).digest()
  return timingSafeEqual(hashA, hashB)
}

// Called by an external scheduler (not by users) — see README for how to
// wire this up as a Render Cron Job. Meant to run every ~5 minutes; the
// 55–65min matching window means an occasional missed or late run still
// gets caught by the next one.
internalRouter.get('/api/internal/send-boarding-reminders', async (req, res) => {
  const expectedSecret = process.env.CRON_SECRET
  if (!expectedSecret) {
    res.status(500).json({ error: 'CRON_SECRET is not configured' })
    return
  }

  const providedSecret = req.header('x-cron-secret')
  if (!providedSecret || !safeEqualStrings(providedSecret, expectedSecret)) {
    res.status(401).json({ error: 'Unauthorized' })
    return
  }

  const now = new Date()
  const windowStart = new Date(now.getTime() + REMINDER_WINDOW_MIN_MINUTES * 60 * 1000)
  const windowEnd = new Date(now.getTime() + REMINDER_WINDOW_MAX_MINUTES * 60 * 1000)

  const matches = await db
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
        eq(bookings.boardingStatus, 'not_started'),
        isNull(bookings.reminderSentAt),
        gte(workshopSlots.startTime, windowStart),
        lte(workshopSlots.startTime, windowEnd),
      ),
    )

  let sent = 0
  let failed = 0

  // Sequential, not Promise.all — keeps this gentle on Resend's rate limits
  // and each notify() call already isolates its own failure, so one bad
  // send can't block the rest of the batch either way.
  for (const match of matches) {
    const ok = await sendBoardingReminderNotification({
      booking: match.booking,
      workshop: { title: match.workshopTitle },
      slot: match.slot,
    })

    if (ok) {
      await db
        .update(bookings)
        .set({ reminderSentAt: new Date() })
        .where(eq(bookings.id, match.booking.id))
      sent++
    } else {
      failed++
    }
  }

  res.json({ processed: matches.length, sent, failed })
})
