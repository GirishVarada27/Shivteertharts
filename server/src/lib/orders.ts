import { eq, sql } from 'drizzle-orm'
import { db } from '../db/index.js'
import { orders, payments, type Workshop, type WorkshopSlot } from '../db/schema.js'

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0]

const ORDER_NUMBER_PREFIX = 'SA'
const MAX_ORDER_NUMBER_ATTEMPTS = 5

async function generateOrderNumber(tx: Tx): Promise<string> {
  const year = new Date().getFullYear()
  const [{ count }] = await tx.execute<{ count: string }>(
    sql`select count(*) as count from ${orders} where ${orders.orderNumber} like ${`${ORDER_NUMBER_PREFIX}-${year}-%`}`,
  )
  const sequence = Number(count) + 1
  return `${ORDER_NUMBER_PREFIX}-${year}-${String(sequence).padStart(4, '0')}`
}

// Creates the order for a just-created booking, in the same transaction —
// a booking should never exist without one. Order-number collisions under
// concurrent bookings are possible (the count-based sequence isn't itself
// locked), so this retries a few times against the DB's unique constraint
// rather than trying to serialize number generation.
export async function createOrderForBooking(
  tx: Tx,
  params: {
    bookingId: string
    workshop: Pick<Workshop, 'title' | 'price'>
    slot: Pick<WorkshopSlot, 'startTime'>
    seats: number
  },
) {
  const pricePerSeat = params.workshop.price ?? '0'
  const totalAmount = (Number(pricePerSeat) * params.seats).toFixed(2)

  let lastError: unknown
  for (let attempt = 0; attempt < MAX_ORDER_NUMBER_ATTEMPTS; attempt++) {
    const orderNumber = await generateOrderNumber(tx)
    try {
      const [order] = await tx
        .insert(orders)
        .values({
          bookingId: params.bookingId,
          orderNumber,
          workshopTitle: params.workshop.title,
          slotStartTime: params.slot.startTime,
          seats: params.seats,
          pricePerSeat,
          totalAmount,
          status: 'in_progress',
        })
        .returning()
      return order
    } catch (err) {
      lastError = err
      const code = (err as { code?: string }).code
      if (code !== '23505') throw err // not a unique-violation, don't retry
    }
  }
  throw lastError
}

// Shared sync point: flips the order for a given booking to a new status.
// Called when a booking is cancelled, and (once Stage 6E's "end workshop"
// flow exists) when a boarding reaches 'completed' — same helper, not
// duplicated logic, per the brief.
export async function setOrderStatusForBooking(
  tx: Tx,
  bookingId: string,
  status: 'in_progress' | 'completed' | 'cancelled',
) {
  await tx.update(orders).set({ status }).where(eq(orders.bookingId, bookingId))
}

// amountDue is intentionally never stored — always derived from totalAmount
// minus payments recorded against the booking, so it can't drift out of sync.
export function computeAmountDue(totalAmount: string, amountPaid: number): string {
  return Math.max(Number(totalAmount) - amountPaid, 0).toFixed(2)
}

function computePaymentStatus(
  totalAmount: string,
  amountPaid: number,
): 'unpaid' | 'partially_paid' | 'paid' {
  if (amountPaid <= 0) return 'unpaid'
  if (amountPaid >= Number(totalAmount)) return 'paid'
  return 'partially_paid'
}

// Shared sync point, called whenever a payment is recorded against a
// booking (see POST /api/admin/payments) — recomputes and persists the
// order's paymentStatus. amountDue itself is never persisted; it's derived
// fresh wherever it's read (see computeAmountDue above).
export async function recomputeOrderPaymentStatus(tx: Tx, bookingId: string) {
  const [order] = await tx.select().from(orders).where(eq(orders.bookingId, bookingId))
  if (!order) return null

  const paymentRows = await tx.select().from(payments).where(eq(payments.bookingId, bookingId))
  const amountPaid = paymentRows.reduce((sum, p) => sum + Number(p.amount), 0)
  const paymentStatus = computePaymentStatus(order.totalAmount, amountPaid)

  const [updated] = await tx
    .update(orders)
    .set({ paymentStatus })
    .where(eq(orders.id, order.id))
    .returning()
  return updated
}
